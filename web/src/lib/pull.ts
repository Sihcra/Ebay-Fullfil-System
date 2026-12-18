import "server-only"
import { db } from "./db.ts"
import { isDienSheet, parseDienSheet, soldEbayAddresses, SOLD_EBAY_ID, SOLD_EBAY_TAB } from "./dienSheet.ts"
import { catalogSheetId } from "./catalog.ts"
import { parseItemTab } from "./catalogSheet.ts"
import { parseOrderSheet } from "./orderSheet.ts"
import { readTab, spreadsheetIdFrom, spreadsheetInfo } from "./sheets.ts"

export type PullResult =
  | { ok: true; added: number; updated: number; skipped: number; waiting: number; sources: number }
  | { ok: false; error: string }

type Source = { id: number; name: string; spreadsheet_id: string; tab: string; start_row: number | null; item_tab: string | null }

/** A staff sheet's own design tab: "ITEM" in any case. The shared catalog sheet is not one of them. */
export const ownItemTab = (tabs: { title: string }[]) => tabs.find((t) => t.title.trim().toUpperCase() === "ITEM")?.title ?? null

/** Read one sheet source and add its new orders. Existing orders keep the app's own edits. */
async function pullSource(src: Source) {
  const values = await readTab(src.spreadsheet_id, src.tab)
  // Diễn's sheet has no buyer address: it comes from SOLD EBAY, and orders not there yet wait for a later pull.
  const staff = isDienSheet(values[0] ?? [])
  const { orders, skipped, waiting } = staff
    ? parseDienSheet(values, src.start_row ?? 2, soldEbayAddresses(await readTab(SOLD_EBAY_ID, SOLD_EBAY_TAB)))
    : { ...parseOrderSheet(values), waiting: 0 }
  const conn = db()
  const insert = conn.prepare(
    `INSERT INTO orders (source_id, order_id, item_number, line_no, transaction_id, store, title, order_date,
       first_name, last_name, phone, address1, address2, city, state, zip, country, color, size, quantity,
       ship_service, tracking, sheet_row, sheet_status, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (source_id, order_id, item_number, line_no) DO NOTHING`,
  )
  // Only fields the sheet owns are refreshed. Tracking found in the sheet settles the order.
  const refresh = conn.prepare(
    `UPDATE orders SET sheet_row = ?, sheet_status = ?, ship_service = ?,
       tracking = COALESCE(tracking, ?),
       status = CASE WHEN ? IS NOT NULL AND tracking IS NULL THEN 'synced' ELSE status END
     WHERE source_id = ? AND order_id = ? AND item_number = ? AND line_no = ?`,
  )
  // The buyer's checkout note follows the sheet.
  const setBuyerNote = conn.prepare(
    "UPDATE orders SET buyer_note = ? WHERE source_id = ? AND order_id = ? AND item_number = ? AND line_no = ?",
  )
  // Staff type color + size in "Variations" and fix it there, so both follow the sheet on every pull.
  const refreshVariation = conn.prepare(
    `UPDATE orders SET sheet_color = ?, color = ?, size = ?, order_date = COALESCE(?, order_date)
     WHERE source_id = ? AND order_id = ? AND item_number = ? AND line_no = ?`,
  )
  // The sheet's own design tab, read before the transaction so a network error leaves nothing half-written.
  const ownDesigns = src.item_tab ? parseItemTab(await readTab(src.spreadsheet_id, src.item_tab)) : []
  let added = 0
  let updated = 0
  conn.exec("BEGIN")
  try {
    for (const o of orders) {
      const r = insert.run(src.id, o.orderId, o.itemNumber, o.lineNo, o.transactionId, o.store, o.title, o.orderDate,
        o.firstName, o.lastName, o.phone, o.address1, o.address2, o.city, o.state, o.zip, o.country, o.color, o.size,
        o.quantity, o.shipService, o.tracking, o.sheetRow, o.sheetStatus, o.status)
      if (r.changes > 0) {
        added++
      } else {
        refresh.run(o.sheetRow, o.sheetStatus, o.shipService, o.tracking, o.tracking, src.id, o.orderId, o.itemNumber, o.lineNo)
        updated++
      }
      setBuyerNote.run(o.buyerNote ?? null, src.id, o.orderId, o.itemNumber, o.lineNo)
      if (staff) refreshVariation.run(o.color, o.color, o.size, o.orderDate, src.id, o.orderId, o.itemNumber, o.lineNo)
    }
    // An empty read keeps the old copy, as with the shared ITEM.
    if (ownDesigns.length > 0) {
      conn.prepare("DELETE FROM source_designs WHERE source_id = ?").run(src.id)
      const addDesign = conn.prepare(
        `INSERT INTO source_designs (source_id, item_number, front_url, back_url, mockup_front_url, mockup_back_url, color, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      for (const d of ownDesigns) {
        addDesign.run(src.id, d.item_number, d.front_url, d.back_url, d.mockup_front_url, d.mockup_back_url, d.color, d.note)
      }
    }
    conn.prepare("UPDATE sheet_sources SET last_sync = datetime('now', 'localtime') WHERE id = ?").run(src.id)
    conn.exec("COMMIT")
  } catch (e) {
    conn.exec("ROLLBACK")
    throw e
  }
  return { added, updated, skipped, waiting }
}

/** Pull every source, or only `onlyId` when given. */
export async function pullAllSources(onlyId?: number): Promise<PullResult> {
  const sources = (db().prepare("SELECT id, name, spreadsheet_id, tab, start_row, item_tab FROM sheet_sources ORDER BY id").all() as Source[])
    .filter((s) => onlyId === undefined || s.id === onlyId)
  if (sources.length === 0) return { ok: false, error: "Chưa có file sheet nào. Thêm link sheet ở trang Cài đặt." }
  const total = { added: 0, updated: 0, skipped: 0, waiting: 0 }
  for (const src of sources) {
    try {
      const r = await pullSource(src)
      total.added += r.added
      total.updated += r.updated
      total.skipped += r.skipped
      total.waiting += r.waiting
    } catch (e) {
      return { ok: false, error: `Sheet "${src.name}": ${(e as Error).message}` }
    }
  }
  return { ok: true, ...total, sources: sources.length }
}

export type AddSourceResult = { ok: true; name: string } | { ok: false; error: string }

/** Register a sheet after checking the service account can open it and the tab exists. */
export async function addSource(link: string, tab: string, startRow: number | null = null): Promise<AddSourceResult> {
  const id = spreadsheetIdFrom(link)
  if (!id) return { ok: false, error: "Link không phải link Google Sheet." }
  const tabName = tab.trim() || "Orders"
  try {
    const info = await spreadsheetInfo(id)
    if (!info.tabs.some((t) => t.title === tabName)) {
      return { ok: false, error: `Không có tab "${tabName}". Các tab: ${info.tabs.map((t) => t.title).join(", ")}` }
    }
    db()
      .prepare(
        `INSERT INTO sheet_sources (name, spreadsheet_id, tab, start_row, item_tab) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (spreadsheet_id) DO UPDATE SET name = excluded.name, tab = excluded.tab, start_row = excluded.start_row,
           item_tab = excluded.item_tab`,
      )
      .run(info.title, id, tabName, startRow, id === catalogSheetId() ? null : ownItemTab(info.tabs))
    return { ok: true, name: info.title }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

export function removeSource(id: number) {
  const { n } = db().prepare("SELECT COUNT(*) AS n FROM orders WHERE source_id = ?").get(id) as { n: number }
  if (n > 0) return { ok: false as const, error: `Sheet này đã có ${n} đơn trong app, không xóa được.` }
  db().prepare("DELETE FROM sheet_sources WHERE id = ?").run(id)
  return { ok: true as const }
}
