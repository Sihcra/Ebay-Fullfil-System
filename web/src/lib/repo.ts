import "server-only"
import { toMangoCsv, type MangoRow } from "./csv.ts"
import { db } from "./db.ts"
import { resolveOrder, type Design, type DesignFiles } from "./match.ts"
import type { OrderStatus } from "./status.ts"

type OrderRow = DesignFiles & {
  id: number
  order_id: string
  item_number: string
  order_date: string | null
  store: string | null
  source_id: number | null
  source_name: string | null
  title: string | null
  sheet_status: string | null
  mango_status: string | null
  mango_note: string | null
  review_ok: number
  note: string | null
  color_manual: string | null
  buyer_note: string | null
  mango_checked_at: string | null
  ship_service: string | null
  transaction_id: string | null
  sheet_row: number | null
  created_at: string
  first_name: string | null
  last_name: string | null
  address1: string | null
  address2: string | null
  city: string | null
  state: string | null
  zip: string | null
  country: string | null
  phone: string | null
  style: string | null
  color: string | null
  size: string | null
  quantity: number
  sku: string | null
  production_config: string
  status: string
  tracking: string | null
}

export type OrderView = {
  id: number
  orderId: string
  itemNumber: string
  date: string
  source: string // sheet the order came from, i.e. whose order it is
  store: string
  title: string
  sheetStatus: string
  mangoStatus: string | null
  customer: string
  style: string
  color: string
  size: string
  quantity: number
  sku: string | null
  productionConfig: string
  review: string | null
  country: string
  address: string
  phone: string
  frontUrl: string | null
  backUrl: string | null
  status: OrderStatus
  tracking: string | null
  buyerNote: string | null
}

const all = <T,>(sql: string, ...params: (string | number | null)[]) =>
  db().prepare(sql).all(...params) as unknown as T[]

type CatalogDesign = Design & { item_number: string }

/** A staff sheet's own ITEM row wins over the shared ITEM, field by field: an empty cell there keeps the shared value. */
function mergeDesign(shared: CatalogDesign | undefined, own: CatalogDesign | undefined): CatalogDesign | undefined {
  if (!own) return shared
  const out = { ...(shared ?? own) } as Record<string, unknown>
  for (const [k, v] of Object.entries(own)) if (v !== null && v !== "") out[k] = v
  return out as CatalogDesign
}

function resolvedOrders(onlyId?: number) {
  const designs = new Map(all<CatalogDesign>("SELECT * FROM designs").map((d) => [d.item_number, d]))
  const ownDesigns = new Map(
    all<CatalogDesign & { source_id: number }>("SELECT * FROM source_designs").map(({ source_id, ...d }) => [
      `${source_id}:${d.item_number}`,
      d as CatalogDesign,
    ]),
  )
  const designsFor = (row: OrderRow) => {
    const item = row.item_number.trim()
    const own = ownDesigns.get(`${row.source_id}:${item}`)
    return own ? new Map([[item, mergeDesign(designs.get(item), own)!]]) : designs
  }
  const skuMap = new Map(all<{ key: string; sku: string }>("SELECT key, sku FROM sku_map").map((s) => [s.key, s.sku]))
  const rows = all<OrderRow>(
    `SELECT o.*, s.name AS source_name FROM orders o LEFT JOIN sheet_sources s ON s.id = o.source_id
     ${onlyId === undefined ? "" : "WHERE o.id = ?"}
     ORDER BY o.order_date DESC, o.id DESC`,
    ...(onlyId === undefined ? [] : [onlyId]),
  )
  return rows.map((row) => {
    const ds = designsFor(row)
    return { row, r: resolveOrder(row, ds, skuMap), design: ds.get(row.item_number.trim()) ?? null }
  })
}

export function listOrders(): OrderView[] {
  return resolvedOrders().map(({ row, r }) => ({
    id: row.id,
    orderId: row.order_id,
    itemNumber: row.item_number,
    date: row.order_date ?? "",
    source: row.source_name ?? "",
    store: row.store ?? row.source_name ?? "",
    title: row.title ?? "",
    sheetStatus: row.sheet_status ?? "",
    mangoStatus: row.mango_status,
    customer: [row.first_name, row.last_name].filter(Boolean).join(" "),
    style: row.style ?? "",
    color: r.color ?? (r.colorSuggestion ? `${r.colorSuggestion}?` : ""),
    size: row.size ?? "",
    quantity: row.quantity,
    sku: r.sku,
    productionConfig: r.production_config,
    review: r.review,
    country: row.country ?? "",
    address: [row.address1, row.address2, row.city, [row.state, row.zip].filter(Boolean).join(" "), row.country]
      .filter(Boolean)
      .join(", "),
    phone: row.phone ?? "",
    frontUrl: r.front_url,
    backUrl: r.back_url,
    status: r.status as OrderStatus,
    tracking: row.tracking,
    buyerNote: row.buyer_note?.trim() || null,
  }))
}

export const listDesigns = () =>
  all<DesignFiles & { item_number: string; title: string | null }>("SELECT * FROM designs ORDER BY item_number")

export type DesignListRow = DesignFiles & { item_number: string; title: string | null; color: string | null; design_date: string | null }

export type DesignSort = "date_desc" | "date_asc" | "item"
export type DesignFilter = { from?: string; to?: string; sort?: DesignSort }

const DESIGN_ORDER: Record<DesignSort, string> = {
  // Designs without a date go last either way.
  date_desc: "design_date IS NULL, design_date DESC, item_number",
  date_asc: "design_date IS NULL, design_date ASC, item_number",
  item: "item_number",
}

/** One page of the design catalog, searched by item number, name or color, within a design date range (yyyy-mm-dd). */
export function searchDesigns(q: string, page: number, f: DesignFilter = {}, pageSize = 50): { rows: DesignListRow[]; total: number } {
  const like = `%${q.trim().replace(/[!%_]/g, (c) => "!" + c)}%`
  const conds: string[] = []
  const params: string[] = []
  if (q.trim()) {
    conds.push("(item_number LIKE ? ESCAPE '!' OR title LIKE ? ESCAPE '!' OR color LIKE ? ESCAPE '!')")
    params.push(like, like, like)
  }
  if (f.from) conds.push("design_date >= ?"), params.push(f.from)
  if (f.to) conds.push("design_date <= ?"), params.push(f.to)
  const where = conds.length ? `WHERE ${conds.join(" AND ")}` : ""
  const total = all<{ n: number }>(`SELECT COUNT(*) AS n FROM designs ${where}`, ...params)[0].n
  const offset = (Math.max(1, page) - 1) * pageSize
  const order = DESIGN_ORDER[f.sort ?? "date_desc"] ?? DESIGN_ORDER.date_desc
  const rows = all<DesignListRow>(`SELECT * FROM designs ${where} ORDER BY ${order} LIMIT ? OFFSET ?`, ...params, pageSize, offset)
  // node:sqlite rows have a null prototype, which React cannot pass to a client component.
  return {
    rows: rows.map((d) => ({
      item_number: d.item_number,
      title: d.title,
      color: d.color,
      design_date: d.design_date,
      front_url: d.front_url,
      back_url: d.back_url,
      mockup_front_url: d.mockup_front_url,
      mockup_back_url: d.mockup_back_url,
    })),
    total,
  }
}

export const listSkus = () =>
  all<{ key: string; label: string; sku: string; line: string }>("SELECT * FROM sku_map ORDER BY label")

export const listSources = () =>
  all<{ id: number; name: string; spreadsheet_id: string; tab: string; start_row: number | null; last_sync: string | null; rows: number }>(
    `SELECT s.*, (SELECT COUNT(*) FROM orders o WHERE o.source_id = s.id) AS rows FROM sheet_sources s ORDER BY s.name`,
  )

export const listExports = () =>
  all<{ id: number; created_at: string; line: string; file_name: string; orders: number }>(
    `SELECT e.id, e.created_at, e.line, e.file_name, COUNT(i.order_row_id) AS orders
     FROM exports e LEFT JOIN export_items i ON i.export_id = e.id GROUP BY e.id ORDER BY e.id DESC`,
  )

export function getExportCsv(id: number) {
  return db().prepare("SELECT file_name, csv FROM exports WHERE id = ?").get(id) as
    | { file_name: string; csv: string }
    | undefined
}

export type ExportResult = { ok: true; id: number; count: number } | { ok: false; error: string }

/** Build a Mango CSV for the given order rows and mark them exported. Re-export is allowed. */
export function createExport(ids: number[], line = "FASTUS"): ExportResult {
  const wanted = new Set(ids)
  const picked = resolvedOrders().filter(({ row }) => wanted.has(row.id))
  if (picked.length === 0) return { ok: false, error: "Chưa chọn đơn nào." }

  // Never send Mango an order it already has: that would print and ship it twice.
  const done = picked.filter(
    ({ row, r }) =>
      ["tracking", "synced"].includes(r.status) ||
      Boolean(row.tracking) ||
      (row.mango_status !== null && !["missing", "rejected"].includes(row.mango_status)),
  )
  if (done.length > 0) {
    return {
      ok: false,
      error: `${done.length} đơn đã có trên Mango hoặc đã có tracking, không xuất lại: ${done.map(({ row }) => row.order_id).join(", ")}`,
    }
  }
  const held = picked.filter(({ r }) => r.review)
  if (held.length > 0) {
    return {
      ok: false,
      error: `${held.length} đơn cần xem xét trước khi xuất: ${held.map(({ row }) => row.order_id).join(", ")}`,
    }
  }
  const blocked = picked.filter(({ r }) => !r.sku || (!r.front_url && !r.back_url))
  if (blocked.length > 0) {
    return {
      ok: false,
      error: `${blocked.length} đơn còn thiếu design hoặc SKU: ${blocked.map(({ row }) => row.order_id).join(", ")}`,
    }
  }

  const rows: MangoRow[] = picked.map(({ row, r }) => ({
    order_id: row.order_id,
    sku: r.sku,
    first_name: row.first_name,
    last_name: row.last_name,
    address_line_1: row.address1,
    address_line_2: row.address2,
    city: row.city,
    state: row.state,
    zip: row.zip,
    country: row.country,
    phone: row.phone,
    quantity: row.quantity,
    production_config: r.production_config,
    front_url: r.front_url,
    mockup_front_url: r.mockup_front_url,
    back_url: r.back_url,
    mockup_back_url: r.mockup_back_url,
  }))

  const fileName = `mango-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.csv`
  const conn = db()
  conn.exec("BEGIN")
  try {
    const { lastInsertRowid } = conn
      .prepare("INSERT INTO exports (line, file_name, csv) VALUES (?, ?, ?)")
      .run(line, fileName, toMangoCsv(rows))
    const id = Number(lastInsertRowid)
    const addItem = conn.prepare("INSERT INTO export_items (export_id, order_row_id) VALUES (?, ?)")
    const mark = conn.prepare("UPDATE orders SET status = 'exported' WHERE id = ? AND status NOT IN ('tracking', 'synced')")
    for (const { row } of picked) {
      addItem.run(id, row.id)
      mark.run(row.id)
    }
    conn.exec("COMMIT")
    return { ok: true, id, count: picked.length }
  } catch (e) {
    conn.exec("ROLLBACK")
    return { ok: false, error: `Không lưu được file xuất: ${(e as Error).message}` }
  }
}

export type OrderDetail = {
  row: OrderRow
  resolved: ReturnType<typeof resolveOrder>
  design: (Design & { item_number: string }) | null
  exports: { id: number; created_at: string; file_name: string }[]
}

/** All lines of one eBay order, oldest first. The order page URL is the eBay order ID. */
export const orderLines = (orderId: string) =>
  all<{ id: number; item_number: string; title: string | null }>(
    "SELECT id, item_number, title FROM orders WHERE order_id = ? ORDER BY id",
    orderId,
  )

export function getOrderDetail(id: number): OrderDetail | null {
  const [hit] = resolvedOrders(id)
  if (!hit) return null
  const design = hit.design
  const exports = all<{ id: number; created_at: string; file_name: string }>(
    `SELECT e.id, e.created_at, e.file_name FROM exports e JOIN export_items i ON i.export_id = e.id
     WHERE i.order_row_id = ? ORDER BY e.id DESC`,
    id,
  )
  return { row: hit.row, resolved: hit.r, design, exports }
}

// Fields a person may change on one order. Empty text clears a manual override (null = use ITEM / SizeTT).
export const EDITABLE = [
  "first_name", "last_name", "phone", "address1", "address2", "city", "state", "zip", "country",
  "size", "quantity", "color_manual", "sku", "production_config", "front_url", "back_url", "mockup_front_url", "mockup_back_url",
  "review_ok", "note",
] as const
export type OrderEdit = Partial<Record<(typeof EDITABLE)[number], string | number | null>>

export function updateOrder(id: number, edit: OrderEdit): { ok: true } | { ok: false; error: string } {
  const sets: string[] = []
  const values: (string | number | null)[] = []
  for (const k of EDITABLE) {
    if (!(k in edit)) continue
    let v = edit[k]
    if (k === "quantity") {
      const n = Number(v)
      if (!Number.isInteger(n) || n < 1) return { ok: false, error: "Số lượng phải là số nguyên từ 1." }
      v = n
    } else if (k === "review_ok") {
      v = v ? 1 : 0
    } else if (k === "production_config") {
      if (v !== "" && v !== "large" && v !== "normal") return { ok: false, error: "Khổ in chỉ nhận theo ITEM, thường hoặc lớn." }
    } else {
      v = typeof v === "string" ? v.trim() : v
      if (k.endsWith("_url") && v && !/^https?:\/\//i.test(String(v))) return { ok: false, error: `Link ${k} phải bắt đầu bằng http.` }
      if (k === "sku" && v) v = String(v).toUpperCase()
      if (k === "size" && v) v = String(v).toUpperCase()
      if (v === "") v = null
    }
    sets.push(`${k} = ?`)
    values.push(v ?? null)
  }
  if (sets.length === 0) return { ok: false, error: "Không có gì để lưu." }
  const r = db().prepare(`UPDATE orders SET ${sets.join(", ")} WHERE id = ?`).run(...values, id)
  return r.changes ? { ok: true } : { ok: false, error: "Không tìm thấy đơn." }
}
