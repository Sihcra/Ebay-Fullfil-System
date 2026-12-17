import { test } from "node:test"
import assert from "node:assert/strict"
import { colorFromTitle, parseEbayDate, parseOrderSheet, parseSize, splitName } from "./orderSheet.ts"

// Synthetic rows in the same shape as the real Orders tab.
const HEADER = [
  "Profile", "Seller ID", "Sales Record Number", "Order Number", "Item Number", "Item Title", "Variation Details",
  "Custom Label", "Quantity", "Sold For", "Shipping And Handling", "Total Price", "Ship To Name", "Ship To Phone",
  "Ship To Address 1", "Ship To Address 2", "Ship To City", "Ship To State", "Ship To Zip", "Ship To Country",
  "Buyer Username", "Buyer Note", "Sale Date", "Paid On Date", "Ship By Date", "Shipping Service", "Tracking Number",
  "Transaction ID", "Ngày lấy", "Key", "TRẠNG THÁI",
]
function row(over: Record<string, string>): string[] {
  const base: Record<string, string> = {
    Profile: "STORE-1", "Order Number": "01-0000-0001", "Item Number": "100000000001",
    "Item Title": "Retro Band Black T shirt", "Variation Details": "XL", Quantity: "1",
    "Ship To Name": "Jane Q Doe", "Ship To Address 1": "1 Example St", "Ship To City": "Town",
    "Ship To State": "CA", "Ship To Zip": "90000", "Ship To Country": "United States",
    "Sale Date": "Dec-05-26", "Transaction ID": "900",
  }
  const r = { ...base, ...over }
  return HEADER.map((h) => r[h] ?? "")
}

test("eBay dates become ISO", () => {
  assert.equal(parseEbayDate("Oct-07-26"), "2026-10-07")
  assert.equal(parseEbayDate("09/10/2026"), null)
})

test("size from plain and bracketed variations", () => {
  assert.equal(parseSize("[Size T-shirt:4XL]"), "4XL")
  assert.equal(parseSize("[Size's:S]"), "S")
  assert.equal(parseSize("l"), "L")
  assert.equal(parseSize(""), null)
})

test("color comes from the title, longest name wins", () => {
  assert.equal(colorFromTitle("Vtg Movie Black T shirt"), "Black")
  assert.equal(colorFromTitle("Band tee Forest Green unisex"), "Forest Green")
  assert.equal(colorFromTitle("Blackened band tee"), null)
})

test("names split on the last word", () => {
  assert.deepEqual(splitName("Jane Q Doe"), { firstName: "Jane Q", lastName: "Doe" })
  assert.deepEqual(splitName("Cher"), { firstName: "Cher", lastName: "" })
})

test("rows parse with status from tracking and sheet status", () => {
  const { orders, skipped } = parseOrderSheet([
    HEADER,
    row({}),
    row({ "Order Number": "02", "Tracking Number": "9400", "TRẠNG THÁI": "Đã giao 13/10" }),
    row({ "Order Number": "03", "TRẠNG THÁI": "Chưa thấy trên Mango (sẽ tra lại)" }),
    row({ "Order Number": "" , "Item Title": "stray note" }),
    [],
  ])
  assert.equal(skipped, 1)
  assert.deepEqual(orders.map((o) => o.status), ["new", "synced", "exported"])
  const o = orders[0]
  assert.equal(o.sheetRow, 2)
  assert.equal(o.country, "US")
  assert.equal(o.color, "Black")
  assert.equal(o.size, "XL")
  assert.equal(o.orderDate, "2026-12-05")
  assert.equal(o.lastName, "Doe")
})

test("same order + item twice gets line 2", () => {
  const { orders } = parseOrderSheet([HEADER, row({ "Transaction ID": "1" }), row({ "Transaction ID": "2" })])
  assert.deepEqual(orders.map((o) => o.lineNo), [1, 2])
})

test("missing key column is an error", () => {
  assert.throws(() => parseOrderSheet([["Profile", "Item Number"]]), /Order Number/)
})
