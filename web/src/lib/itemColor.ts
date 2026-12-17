import "server-only"
import { catalogSheetId } from "./catalog.ts"
import { db } from "./db.ts"
import { normalizeColor } from "./match.ts"
import { readTab, writeCell } from "./sheets.ts"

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
    const colA = await readTab(sheet, "ITEM", "A:A")
    rows = colA.flatMap((r, i) => ((r[0] ?? "").trim() === item ? [i + 1] : []))
    if (rows.length === 0) return { ok: true, itemRows: 0, note: `Item ${item} chưa có trong ITEM nên chỉ lưu màu cho đơn.` }
    for (const r of rows) await writeCell(sheet, "ITEM", `F${r}`, known)
  } catch (e) {
    return { ok: false, error: `Đã lưu màu cho đơn, nhưng ghi ITEM lỗi: ${(e as Error).message}` }
  }
  conn.prepare("UPDATE designs SET color = ? WHERE item_number = ?").run(known, item)
  return { ok: true, itemRows: rows.length }
}
