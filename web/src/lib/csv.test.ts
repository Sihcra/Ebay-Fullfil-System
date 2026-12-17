import { test } from "node:test"
import assert from "node:assert/strict"
import { MANGO_COLUMNS, toMangoCsv } from "./csv.ts"

test("header is the 35 Sheet26 columns in order", () => {
  const header = toMangoCsv([]).split("\r\n")[0].split(",")
  assert.equal(header.length, 35)
  assert.deepEqual(header, [...MANGO_COLUMNS])
  assert.equal(header[0], "order_id")
  assert.equal(header[34], "ioss_number")
})

test("row fills defaults and keeps column positions", () => {
  const line = toMangoCsv([{ order_id: "11-00001-00001", sku: "5000BK0000L", quantity: 2 }]).split("\r\n")[1]
  const cells = line.split(",")
  assert.equal(cells.length, 35)
  assert.equal(cells[MANGO_COLUMNS.indexOf("order_id")], "11-00001-00001")
  assert.equal(cells[MANGO_COLUMNS.indexOf("shipping_method")], "standard")
  assert.equal(cells[MANGO_COLUMNS.indexOf("preferred_carrier")], "auto")
  assert.equal(cells[MANGO_COLUMNS.indexOf("quantity")], "2")
})

test("commas, quotes and newlines are escaped", () => {
  const out = toMangoCsv([{ address_line_1: '12 Main St, Apt "B"', note: "a\nb" }])
  assert.match(out, /"12 Main St, Apt ""B"""/)
  assert.match(out, /"a\nb"/)
})
