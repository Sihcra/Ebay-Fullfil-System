import { test } from "node:test"
import assert from "node:assert/strict"
import { isDienSheet, parseDienSheet, parseDmy, soldEbayAddresses, splitVariation } from "./dienSheet.ts"

// Synthetic rows in the same shape as Diễn's sheet and SOLD EBAY "Data".
const DIEN = [
  ["", "Profile", "Date", "Order ID", "Item Number", "Image", "Title", "Variations", "TRACKING", "Quantity", "CARRIER", "TRẠNG THÁI"],
  ["", "S1", "16/12/2026", "01-0001", "100", "", "Old", "Black M", "", "1", "", ""],
  ["", "S1", "17/12/2026", "01-0002", "101", "", "Band Tee", "Light grey 3XL", "9400", "1", "USPS", "Chưa có thông tin"],
  ["", "S2", "17/12/2026", "01-0003", "102", "", "Movie Tee", "Black M", "", "2", "", "Chưa thấy trên Mango (sẽ tra lại)"],
  ["", "S2", "", "01-0004", "103", "", "Not in SOLD EBAY", "White L", "", "1", "", ""],
]
const SOLD = [
  ["Stt", "Item Number", "Tracking", "Date", "Order", "Shop Name", "Name", "Street", "Apt", "City", "State", "Zip Code", "Country"],
  ["1", "", "", "12/17/2026", "01-0002", "", "Jane Q Doe", "1 Example St", "", "Town", "CA", "90000", "United States"],
  ["2", "", "", "12/17/2026", "01-0003", "", "John Roe", "2 Sample Rd", "Apt 4", "City", "NY", "10000", "United States"],
]

test("helpers", () => {
  assert.equal(parseDmy("17/12/2026"), "2026-12-17")
  assert.equal(parseDmy("Dec-17-26"), null)
  assert.deepEqual(splitVariation("Light grey 3XL"), { color: "Light Grey", size: "3XL" })
  assert.deepEqual(splitVariation("M"), { color: null, size: "M" })
  assert.ok(isDienSheet(DIEN[0]))
  assert.ok(!isDienSheet(["Order Number", "Item Number"]))
})

test("reads from the start row, joins SOLD EBAY, waits for missing addresses", () => {
  const r = parseDienSheet(DIEN, 3, soldEbayAddresses(SOLD))
  assert.equal(r.waiting, 1)
  assert.deepEqual(r.orders.map((o) => [o.sheetRow, o.orderId, o.status]), [[3, "01-0002", "synced"], [4, "01-0003", "new"]])
  const o = r.orders[1]
  assert.equal(o.firstName, "John")
  assert.equal(o.address2, "Apt 4")
  assert.equal(o.country, "US")
  assert.equal(o.quantity, 2)
  assert.equal(o.orderDate, "2026-12-17")
  assert.equal(o.color, "Black")
  assert.equal(o.size, "M")
})

test("Tâm's sheet: other header names, date in column A", () => {
  const TAM = [
    ["https://drive.example/x", "ACC", "Order", "ID", "Size Mau", "TRACKING", "Quantity", "CARRIER", "TRẠNG THÁI"],
    ["17/12/2026", "AE1", "01-0003", "555", "WHITE M ", "", "1", "", ""],
  ]
  assert.ok(isDienSheet(TAM[0]))
  const [o] = parseDienSheet(TAM, 2, soldEbayAddresses(SOLD)).orders
  assert.deepEqual([o.store, o.orderId, o.itemNumber, o.color, o.size, o.orderDate], ["AE1", "01-0003", "555", "White", "M", "2026-12-17"])
})
