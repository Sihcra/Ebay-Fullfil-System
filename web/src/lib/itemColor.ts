import "server-only"
import { catalogSheetId } from "./catalog.ts"
import { itemOffset } from "./catalogSheet.ts"
import { db } from "./db.ts"
import { normalizeColor } from "./match.ts"
import { appendRows, readTab, writeCell } from "./sheets.ts"

const col = (i: number) => String.fromCharCode(65 + i)
export const todayVN = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" })

/**
 * ITEM as it is now. Columns below are named as in the old layout (A item ... F color); `at` moves them
 * right when the sheet has a DATE column in A, and `rowsOf` gives the 1-based sheet rows of an item.
 */
async function readItem(sheet: string) {
  const rows = await readTab(sheet, "ITEM", "A:H")
  const o = itemOffset(rows[0])
  return {
    rows,
    o,
    at: (letter: string) => col(letter.charCodeAt(0) - 65 + o),
    rowsOf: (item: string) => rows.flatMap((r, i) => ((r[o] ?? "").trim() === item ? [i + 1] : [])),
  }
}

/** Append ITEM rows given in the old layout (A item ... G source); with a DATE column, today's date goes in front. */
export async function appendItemRows(sheet: string, rows: string[][]) {
  const o = itemOffset((await readTab(sheet, "ITEM", "A1:A1"))[0])
  return appendRows(sheet, "ITEM", o ? rows.map((r) => [todayVN(), ...r]) : rows)
}

/** Shirt colors Mango knows: the color part of every SizeTT label ("Forest Green XL" -> "Forest Green"), as SizeTT writes it. */
export function shirtColors(): string[] {
  const labels = db().prepare("SELECT label FROM sku_map ORDER BY label").all() as { label: string }[]
  const out = new Map<string, string>()
  for (const { label } of labels) {
    const parts = label.trim().split(/\s+/)
    if (parts.length < 2) continue
    parts.pop()
    const color = parts.join(" ")
    if (!out.has(normalizeColor(color))) out.set(normalizeColor(color), color)
  }
  return [...out.values()].sort((a, b) => a.localeCompare(b))
}

export type SaveColorResult =
  | { ok: true; itemRows: number; note?: string }
  | { ok: false; error: string }

/**
 * Save the shirt color picked on an order: on the order itself, then in ITEM column F on every row of
 * that item (and in the local catalog), so later orders of the same item get the color too.
 */
export async function saveOrderColor(orderId: number, color: string): Promise<SaveColorResult> {
  const known = shirtColors().find((c) => normalizeColor(c) === normalizeColor(color))
  if (!known) return { ok: false, error: `Màu "${color}" không có trong SizeTT.` }
  const conn = db()
  const order = conn.prepare("SELECT item_number FROM orders WHERE id = ?").get(orderId) as { item_number: string } | undefined
  if (!order) return { ok: false, error: "Không tìm thấy đơn." }
  conn.prepare("UPDATE orders SET color_manual = ? WHERE id = ?").run(known, orderId)

  const item = order.item_number.trim()
  const sheet = catalogSheetId()
  if (!sheet) return { ok: true, itemRows: 0, note: "Chưa có sheet ITEM ở trang Cài đặt nên chỉ lưu màu cho đơn." }
  let rows: number[]
  try {
    const it = await readItem(sheet)
    rows = it.rowsOf(item)
    if (rows.length === 0) return { ok: true, itemRows: 0, note: `Item ${item} chưa có trong ITEM nên chỉ lưu màu cho đơn.` }
    for (const r of rows) await writeCell(sheet, "ITEM", `${it.at("F")}${r}`, known)
  } catch (e) {
    return { ok: false, error: `Đã lưu màu cho đơn, nhưng ghi ITEM lỗi: ${(e as Error).message}` }
  }
  conn.prepare("UPDATE designs SET color = ? WHERE item_number = ?").run(known, item)
  return { ok: true, itemRows: rows.length }
}

/**
 * "Lớn" picked as the print size on an order: write "large" into ITEM column E on every row of the item
 * (kept in front of a note already there), or append a row when ITEM has none, so later orders get it too.
 */
export async function writeItemLarge(orderId: number): Promise<{ ok: true; note: string } | { ok: false; error: string }> {
  const conn = db()
  const order = conn
    .prepare("SELECT item_number, color_manual, front_url, back_url, mockup_front_url FROM orders WHERE id = ?")
    .get(orderId) as OrderLinks | undefined
  if (!order) return { ok: false, error: "Không tìm thấy đơn." }
  const item = order.item_number.trim()
  const sheet = catalogSheetId()
  if (!sheet) return { ok: true, note: "Chưa có sheet ITEM ở trang Cài đặt nên khổ Lớn chỉ lưu cho đơn." }
  const design = conn.prepare("SELECT * FROM designs WHERE item_number = ?").get(item) as
    | (Record<LinkKey, string | null> & { color: string | null; note: string | null })
    | undefined
  let note: string
  try {
    const it = await readItem(sheet)
    const rows = it.rowsOf(item).map((row) => ({ row, e: (it.rows[row - 1][it.o + 4] ?? "").trim() }))
    if (rows.length > 0) {
      let written = 0
      for (const { row, e } of rows) {
        if (/\blarge\b/i.test(e)) continue
        await writeCell(sheet, "ITEM", `${it.at("E")}${row}`, e ? `large ${e}` : "large")
        written++
      }
      note = written ? `Đã ghi "large" vào cột E ở ${written} dòng ITEM.` : "ITEM đã ghi large sẵn."
    } else {
      const link = (k: LinkKey) => (order[k] || design?.[k] || "").trim()
      const c = (order.color_manual || design?.color || "").replace(/^[=+@-]+/, "").trim()
      await appendItemRows(sheet, [[item, link("front_url"), link("back_url"), link("mockup_front_url"), "large", c, "Nhập tay"]])
      note = `Item ${item} chưa có trong ITEM, đã thêm dòng mới ghi large.`
    }
  } catch (e) {
    return { ok: false, error: `Ghi ITEM lỗi: ${(e as Error).message}` }
  }
  conn.prepare("INSERT INTO designs (item_number, design_date) VALUES (?, ?) ON CONFLICT (item_number) DO NOTHING").run(item, todayVN())
  const old = design?.note?.trim() ?? ""
  if (!/\blarge\b/i.test(old)) conn.prepare("UPDATE designs SET note = ? WHERE item_number = ?").run(old ? `large ${old}` : "large", item)
  return { ok: true, note }
}

/** Strip the word "large" from an ITEM note, keeping anything else written there. */
export const withoutLarge = (note: string) => note.replace(/\blarge\b/gi, "").replace(/\s{2,}/g, " ").trim()

/** "Thường" picked on an order: remove "large" from ITEM column E on every row of the item, other notes stay. */
export async function clearItemLarge(orderId: number): Promise<{ ok: true; note: string } | { ok: false; error: string }> {
  const conn = db()
  const order = conn.prepare("SELECT item_number FROM orders WHERE id = ?").get(orderId) as { item_number: string } | undefined
  if (!order) return { ok: false, error: "Không tìm thấy đơn." }
  const item = order.item_number.trim()
  const sheet = catalogSheetId()
  if (!sheet) return { ok: true, note: "" }
  let written = 0
  try {
    const it = await readItem(sheet)
    for (const row of it.rowsOf(item)) {
      const e = (it.rows[row - 1][it.o + 4] ?? "").trim()
      if (!/\blarge\b/i.test(e)) continue
      await writeCell(sheet, "ITEM", `${it.at("E")}${row}`, withoutLarge(e))
      written++
    }
  } catch (e) {
    return { ok: false, error: `Ghi ITEM lỗi: ${(e as Error).message}` }
  }
  const d = conn.prepare("SELECT note FROM designs WHERE item_number = ?").get(item) as { note: string | null } | undefined
  if (d?.note) conn.prepare("UPDATE designs SET note = ? WHERE item_number = ?").run(withoutLarge(d.note) || null, item)
  return { ok: true, note: written ? `Đã bỏ "large" ở cột E của ${written} dòng ITEM.` : "" }
}

const LINK_COLUMNS = { front_url: "B", back_url: "C", mockup_front_url: "D" } as const
type LinkKey = keyof typeof LINK_COLUMNS
const LINK_KEYS = Object.keys(LINK_COLUMNS) as LinkKey[]

type OrderLinks = { item_number: string; color_manual: string | null } & Record<LinkKey, string | null>

/** Links typed on the order that ITEM (the local copy of it) does not have yet. Empty fields never count. */
function pendingLinks(orderId: number): { order: OrderLinks; keys: LinkKey[] } | null {
  const conn = db()
  const order = conn
    .prepare("SELECT item_number, color_manual, front_url, back_url, mockup_front_url FROM orders WHERE id = ?")
    .get(orderId) as OrderLinks | undefined
  if (!order) return null
  const design = conn.prepare("SELECT front_url, back_url, mockup_front_url FROM designs WHERE item_number = ?").get(order.item_number.trim()) as
    | Record<LinkKey, string | null>
    | undefined
  const keys = LINK_KEYS.filter((k) => /^https?:\/\//i.test(order[k]?.trim() ?? "") && order[k]!.trim() !== (design?.[k] ?? "").trim())
  return { order, keys }
}

/** True when the order has design links ITEM is missing, so the page can offer to save them. */
export const hasPendingItemLinks = (orderId: number) => (pendingLinks(orderId)?.keys.length ?? 0) > 0

/**
 * Design links typed on an order also go to ITEM: into columns B, C, D of every row of that item,
 * or as a new row when ITEM does not have the item yet. Empty fields never clear ITEM.
 */
export async function syncOrderLinksToItem(orderId: number): Promise<{ ok: true; note: string } | { ok: false; error: string }> {
  const p = pendingLinks(orderId)
  if (!p) return { ok: false, error: "Không tìm thấy đơn." }
  const { order, keys } = p
  if (keys.length === 0) return { ok: true, note: "" }
  const item = order.item_number.trim()
  if (!catalogSheetId()) return { ok: true, note: "Chưa có sheet ITEM ở trang Cài đặt nên link chỉ lưu cho đơn." }
  const values = Object.fromEntries(keys.map((k) => [k, order[k]!.trim()])) as Partial<Record<LinkKey, string>>
  return writeItemLinks(item, values, order.color_manual)
}

/**
 * Write design links into ITEM columns B, C, D on every row of the item (an empty string clears that cell),
 * or append a new row when ITEM has no row for it. The local catalog follows so orders match at once.
 */
export async function writeItemLinks(
  item: string,
  values: Partial<Record<LinkKey, string>>,
  color?: string | null,
): Promise<{ ok: true; note: string } | { ok: false; error: string }> {
  const sheet = catalogSheetId()
  if (!sheet) return { ok: false, error: "Chưa có sheet ITEM ở trang Cài đặt." }
  const keys = LINK_KEYS.filter((k) => k in values)
  for (const k of keys) {
    const v = values[k]!.trim()
    if (v && !/^https?:\/\//i.test(v)) return { ok: false, error: `Link ${k} phải bắt đầu bằng http.` }
  }
  const conn = db()
  let note: string
  try {
    const it = await readItem(sheet)
    const rows = it.rowsOf(item)
    if (rows.length > 0) {
      for (const r of rows) for (const k of keys) await writeCell(sheet, "ITEM", `${it.at(LINK_COLUMNS[k])}${r}`, values[k]!.trim())
      note = `Đã ghi link design vào ${rows.length} dòng ITEM.`
    } else {
      const design = conn.prepare("SELECT color FROM designs WHERE item_number = ?").get(item) as { color: string | null } | undefined
      const c = (color || design?.color || "").replace(/^[=+@-]+/, "").trim()
      const v = (k: LinkKey) => values[k]?.trim() ?? ""
      await appendItemRows(sheet, [[item, v("front_url"), v("back_url"), v("mockup_front_url"), "", c, "Nhập tay"]])
      note = `Item ${item} chưa có trong ITEM, đã thêm dòng mới.`
    }
  } catch (e) {
    return { ok: false, error: `Ghi ITEM lỗi: ${(e as Error).message}` }
  }
  conn.prepare("INSERT INTO designs (item_number, design_date) VALUES (?, ?) ON CONFLICT (item_number) DO NOTHING").run(item, todayVN())
  for (const k of keys) conn.prepare(`UPDATE designs SET ${k} = ? WHERE item_number = ?`).run(values[k]!.trim() || null, item)
  return { ok: true, note }
}
