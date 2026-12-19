import { test } from "node:test"
import assert from "node:assert/strict"
import { parseItemTab, parseSizeTab, sheetDate, productionConfigOf, reviewReason } from "./catalogSheet.ts"
import { skuKey } from "./match.ts"

const D = (id: string) => `https://drive.google.com/file/d/${id}/view`
const HEADER = ["、", "Front", "back", "MK_front", "MK_BACK"]

test("ITEM rows map columns and skip junk", () => {
  const rows = parseItemTab([
    HEADER,
    ["100000000001", D("f1"), "", "", "", "BLACK "],
    ["100000000002", D("f2"), D("b2"), "", "large", "S ASH"],
    ["not a number", D("x")],
    ["100000000003", "snox"],
  ])
  assert.equal(rows.length, 3)
  assert.deepEqual(rows[0], {
    item_number: "100000000001", front_url: D("f1"), back_url: null, mockup_front_url: null, mockup_back_url: null,
    note: null, color: "BLACK", design_date: null,
  })
  assert.equal(rows[1].back_url, D("b2"))
  assert.equal(rows[1].note, "large")
  assert.equal(rows[2].front_url, null) // "snox" is not a link
})

test("duplicate item numbers merge, later non-empty cells win", () => {
  const [d] = parseItemTab([HEADER, ["111111", D("old"), "", "", "", "White"], ["111111", D("new")]])
  assert.equal(d.front_url, D("new"))
  assert.equal(d.color, "White")
})

test("a staff ITEM header moves the template and color columns", () => {
  const [tam] = parseItemTab([["", "Front", "Back", "template", "color"], ["222222", D("f"), "", "large", "black"]])
  assert.equal(tam.note, "large")
  assert.equal(tam.color, "black")
  const [dien] = parseItemTab([["", "front", "back", "", "TEMPLATE", "Color"], ["333333", D("f"), "", "", "large", "white"]])
  assert.equal(dien.note, "large")
  assert.equal(dien.color, "white")
})

test("large and notes", () => {
  assert.equal(productionConfigOf("large"), "large")
  assert.equal(productionConfigOf("large có in cánh tay"), "large")
  assert.equal(productionConfigOf(null), "")
  assert.equal(reviewReason("large"), null)
  assert.match(reviewReason("IN CANH TAY")!, /IN CANH TAY/)
  assert.match(reviewReason("large có in cánh tay")!, /cánh tay/)
})

test("SizeTT labels become lookup keys", () => {
  const rows = parseSizeTab([[], ["Black S", "5000BK0000S"], ["s ash XL", "18000AH000XL"], ["Black S", "OTHER00000S"], ["note", ""]])
  assert.equal(rows.length, 2)
  assert.equal(rows.find((r) => r.key === skuKey("S ASH", "xl"))?.sku, "18000AH000XL")
  assert.equal(rows.find((r) => r.key === skuKey("black", "S"))?.sku, "5000BK0000S")
})

test("shared ITEM with DATE in column A: columns move one right, date read", () => {
  const rows = parseItemTab([
    ["DATE", "", "Front", "back", "MK_front", "MK_BACK"],
    ["12/19/2026", "100000000001", D("f1"), "", "", "large", "BLACK", "Mun"],
    ["", "100000000002", D("f2"), D("b2"), "", "", "S ASH"],
    ["2026-12-01", "100000000001", "", "", "", "", ""],
  ])
  assert.equal(rows.length, 2)
  assert.deepEqual(rows[0], {
    item_number: "100000000001", front_url: D("f1"), back_url: null, mockup_front_url: null, mockup_back_url: null,
    note: "large", color: "BLACK", design_date: "2026-12-01",
  })
  assert.equal(rows[1].back_url, D("b2"))
  assert.equal(rows[1].color, "S ASH")
  assert.equal(rows[1].design_date, null)
})

test("sheetDate reads ISO and en_US dates only", () => {
  assert.equal(sheetDate("2026-12-19"), "2026-12-19")
  assert.equal(sheetDate("12/9/2026"), "2026-12-09")
  assert.equal(sheetDate("19/12/2026"), null)
  assert.equal(sheetDate("hôm qua"), null)
})
