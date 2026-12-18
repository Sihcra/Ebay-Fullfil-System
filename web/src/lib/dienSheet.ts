// Parse a staff order sheet that only holds item + order number (Diễn's "ORDER DIỄN", Tâm's "Order Tâm").
// Buyer name and address come from the "Data" tab of the SOLD EBAY spreadsheet, matched by order number.
// No imports beyond orderSheet.ts so `node --test` can run it directly.
import { countryCode, splitName, type SheetOrder } from "./orderSheet.ts"

export const SOLD_EBAY_ID = "1V7uGKWL5WimRRS1PXYAgT25DVY-dOUiXnV58Z3rm7ow"
export const SOLD_EBAY_TAB = "Data"

/** A staff sheet has "Order ID" (Diễn) or "Order" + "TRACKING" (Tâm); the eBay export says "Order Number". */
export function isDienSheet(header: string[]) {
  const h = header.map((x) => x.trim())
  return h.includes("Order ID") || (h.includes("Order") && h.includes("TRACKING"))
}

// soldDate: SOLD EBAY "Date" (mm/dd/yyyy) as yyyy-mm-dd, used when the staff sheet leaves its date empty.
type Address = Pick<SheetOrder, "firstName" | "lastName" | "address1" | "address2" | "city" | "state" | "zip" | "country" | "buyerNote"> & {
  soldDate: string | null
}

/** "mm/dd/yyyy" -> "yyyy-mm-dd". */
export function parseMdy(s: string): string | null {
  const m = s.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  return m ? `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}` : null
}

/** SOLD EBAY "Data" rows -> address by order number. */
export function soldEbayAddresses(values: string[][]): Map<string, Address> {
  const header = (values[0] ?? []).map((h) => h.trim())
  const at = (name: string) => header.indexOf(name)
  const c = { order: at("Order"), name: at("Name"), street: at("Street"), apt: at("Apt"), city: at("City"),
    state: at("State"), zip: at("Zip Code"), country: at("Country"), date: at("Date"), note: at("Order Note") }
  if (c.order < 0 || c.name < 0) throw new Error("Tab Data của SOLD EBAY thiếu cột Order hoặc Name")
  const map = new Map<string, Address>()
  for (const r of values.slice(1)) {
    const get = (i: number) => (i >= 0 ? (r[i] ?? "").trim() : "")
    const order = get(c.order)
    if (!order || !get(c.name) || map.has(order)) continue
    map.set(order, {
      ...splitName(get(c.name)),
      address1: get(c.street), address2: get(c.apt), city: get(c.city), state: get(c.state), zip: get(c.zip),
      country: countryCode(get(c.country)),
      soldDate: parseMdy(get(c.date)),
      buyerNote: get(c.note) || null,
    })
  }
  return map
}

/** "dd/mm/yyyy" -> "yyyy-mm-dd". */
export function parseDmy(s: string): string | null {
  const m = s.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : null
}

/** "Light grey 3XL" -> color "Light Grey", size "3XL". The size is the last word. */
export function splitVariation(v: string): { color: string | null; size: string | null } {
  const parts = v.trim().split(/\s+/).filter(Boolean)
  const size = parts.pop()?.toUpperCase() ?? null
  const color = parts.join(" ").toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase())
  return { color: color || null, size }
}

export type DienResult = { orders: SheetOrder[]; skipped: number; waiting: number }

/** Rows from `startRow` (1-based sheet row) on. Orders not yet in SOLD EBAY are counted as waiting, not added. */
export function parseDienSheet(values: string[][], startRow: number, addresses: Map<string, Address>): DienResult {
  const header = (values[0] ?? []).map((h) => h.trim())
  // Each staff member names some columns differently: Diễn's name first, then Tâm's.
  const at = (...names: string[]) => names.map((n) => header.indexOf(n)).find((i) => i >= 0) ?? -1
  // Châm writes "DATE", "Id item" and "HÃNG".
  const c = { store: at("Profile", "ACC"), date: at("Date", "DATE"), orderId: at("Order ID", "Order"),
    itemNumber: at("Item Number", "ID", "Id item"), title: at("Title"), variation: at("Variations", "Size Mau"),
    tracking: at("TRACKING"), quantity: at("Quantity"), carrier: at("CARRIER", "HÃNG"), status: at("TRẠNG THÁI") }
  // Tâm's date sits in column A, whose header cell holds a link instead of "Date".
  if (c.date < 0) c.date = 0
  if (c.orderId < 0 || c.itemNumber < 0) throw new Error("Sheet thiếu cột: Order ID, Item Number")

  const seen = new Map<string, number>()
  const orders: SheetOrder[] = []
  let skipped = 0
  let waiting = 0
  values.forEach((row, i) => {
    const sheetRow = i + 1
    if (sheetRow < Math.max(2, startRow)) return
    const get = (k: number) => (k >= 0 ? (row[k] ?? "").trim() : "")
    const orderId = get(c.orderId)
    const itemNumber = get(c.itemNumber)
    if (!orderId || !itemNumber) {
      if (row.some((x) => x.trim())) skipped++
      return
    }
    const addr = addresses.get(orderId)
    if (!addr) {
      waiting++
      return
    }
    const k = `${orderId}|${itemNumber}`
    const lineNo = (seen.get(k) ?? 0) + 1
    seen.set(k, lineNo)
    const tracking = get(c.tracking) || null
    orders.push({
      sheetRow, store: get(c.store), orderId, itemNumber, transactionId: "", lineNo, title: get(c.title),
      phone: "", ...addr, orderDate: parseDmy(get(c.date)) ?? addr.soldDate, ...splitVariation(get(c.variation)),
      quantity: Math.max(1, Number.parseInt(get(c.quantity), 10) || 1),
      shipService: get(c.carrier), tracking, sheetStatus: get(c.status),
      // Diễn's TRẠNG THÁI is a delivery note, not "handled outside the app": only tracking settles an order.
      status: tracking ? "synced" : "new",
    })
  })
  return { orders, skipped, waiting }
}
