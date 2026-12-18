// Parse the "Orders" tab of the master eBay order sheet (one row per order line, all stores together).
// Columns are found by header name, so reordering columns in the sheet is fine.
// No imports so `node --test` can run it directly.

export type SheetOrder = {
  sheetRow: number // 1-based row in the sheet, for writing tracking back
  store: string // "Profile" column
  orderId: string
  itemNumber: string
  transactionId: string
  lineNo: number // 1 unless the same order + item appears more than once
  title: string
  orderDate: string | null // ISO yyyy-mm-dd
  firstName: string
  lastName: string
  phone: string
  address1: string
  address2: string
  city: string
  state: string
  zip: string
  country: string
  color: string | null
  size: string | null
  quantity: number
  shipService: string
  tracking: string | null
  sheetStatus: string
  status: "new" | "exported" | "synced"
  buyerNote?: string | null // what the buyer wrote at checkout ("Buyer Note" / SOLD EBAY "Order Note")
}

const COL = {
  store: "Profile",
  orderId: "Order Number",
  itemNumber: "Item Number",
  title: "Item Title",
  variation: "Variation Details",
  quantity: "Quantity",
  name: "Ship To Name",
  phone: "Ship To Phone",
  address1: "Ship To Address 1",
  address2: "Ship To Address 2",
  city: "Ship To City",
  state: "Ship To State",
  zip: "Ship To Zip",
  country: "Ship To Country",
  saleDate: "Sale Date",
  shipService: "Shipping Service",
  tracking: "Tracking Number",
  transactionId: "Transaction ID",
  sheetStatus: "TRẠNG THÁI",
  buyerNote: "Buyer Note",
} as const

const REQUIRED: (keyof typeof COL)[] = ["orderId", "itemNumber"]

const MONTHS: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
}

/** eBay "Oct-07-26" -> "2026-10-07". Anything else -> null. */
export function parseEbayDate(s: string): string | null {
  const m = s.trim().match(/^([A-Za-z]{3})-(\d{1,2})-(\d{2}|\d{4})$/)
  const mm = m && MONTHS[m[1].toLowerCase()]
  if (!m || !mm) return null
  const yyyy = m[3].length === 2 ? `20${m[3]}` : m[3]
  return `${yyyy}-${mm}-${m[2].padStart(2, "0")}`
}

/** "[Size T-shirt:XL]", "[Size's:2XL]", "l" -> "XL", "2XL", "L". */
export function parseSize(variation: string): string | null {
  const v = variation.trim()
  if (!v) return null
  const m = v.match(/size[^:\]]*:\s*([^\],]+)/i)
  return (m ? m[1] : v.replace(/^\[|\]$/g, "")).trim().toUpperCase() || null
}

// Longest names first so "forest green" wins over "green".
const COLORS = [
  "sport grey", "heather grey", "dark heather", "forest green", "military green", "irish green", "light blue",
  "light pink", "royal blue", "carolina blue", "ash grey", "black", "white", "navy", "charcoal", "sand", "maroon",
  "forest", "green", "blue", "red", "grey", "gray", "natural", "pink", "purple", "yellow", "orange", "brown", "royal",
]

/** eBay has no color column; the color is written in the title ("... Black T shirt"). */
export function colorFromTitle(title: string): string | null {
  const t = title.toLowerCase()
  const hit = COLORS.find((c) => new RegExp(`\\b${c}\\b`).test(t))
  return hit ? hit.replace(/\b\w/g, (ch) => ch.toUpperCase()) : null
}

const COUNTRIES: Record<string, string> = { "united states": "US", "puerto rico": "PR", canada: "CA" }

export function countryCode(name: string): string {
  return COUNTRIES[name.trim().toLowerCase()] ?? name.trim()
}

export function splitName(full: string): { firstName: string; lastName: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean)
  if (parts.length < 2) return { firstName: parts[0] ?? "", lastName: "" }
  return { firstName: parts.slice(0, -1).join(" "), lastName: parts[parts.length - 1] }
}

/**
 * Status when an order first enters the app:
 * tracking already in the sheet -> "synced"; the sheet already shows a status (handled outside the app) -> "exported";
 * otherwise "new" (match.ts then turns it into missing design / missing SKU / ready).
 */
export function initialStatus(tracking: string | null, sheetStatus: string): SheetOrder["status"] {
  if (tracking) return "synced"
  if (sheetStatus.trim()) return "exported"
  return "new"
}

export type ParseResult = { orders: SheetOrder[]; skipped: number }

export function parseOrderSheet(values: string[][]): ParseResult {
  const header = (values[0] ?? []).map((h) => h.trim())
  const idx = {} as Record<keyof typeof COL, number>
  for (const [k, name] of Object.entries(COL) as [keyof typeof COL, string][]) idx[k] = header.indexOf(name)
  const missing = REQUIRED.filter((k) => idx[k] < 0).map((k) => COL[k])
  if (missing.length) throw new Error(`Sheet thiếu cột: ${missing.join(", ")}`)

  const seen = new Map<string, number>()
  const orders: SheetOrder[] = []
  let skipped = 0
  values.slice(1).forEach((row, i) => {
    const get = (k: keyof typeof COL) => (idx[k] >= 0 ? (row[idx[k]] ?? "").trim() : "")
    const orderId = get("orderId")
    const itemNumber = get("itemNumber")
    if (!orderId || !itemNumber) {
      if (row.some((c) => c.trim())) skipped++
      return
    }
    const k = `${orderId}|${itemNumber}`
    const lineNo = (seen.get(k) ?? 0) + 1
    seen.set(k, lineNo)
    const title = get("title")
    const tracking = get("tracking") || null
    const sheetStatus = get("sheetStatus")
    orders.push({
      sheetRow: i + 2,
      store: get("store"),
      orderId,
      itemNumber,
      transactionId: get("transactionId"),
      lineNo,
      title,
      orderDate: parseEbayDate(get("saleDate")),
      ...splitName(get("name")),
      phone: get("phone"),
      address1: get("address1"),
      address2: get("address2"),
      city: get("city"),
      state: get("state"),
      zip: get("zip"),
      country: countryCode(get("country")),
      color: colorFromTitle(title),
      size: parseSize(get("variation")),
      quantity: Math.max(1, Number.parseInt(get("quantity"), 10) || 1),
      shipService: get("shipService"),
      tracking,
      sheetStatus,
      status: initialStatus(tracking, sheetStatus),
      buyerNote: get("buyerNote") || null,
    })
  })
  return { orders, skipped }
}
