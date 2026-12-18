import { test } from "node:test"
import assert from "node:assert/strict"
import { resolveOrder, skuKey, skuKeyFromLabel, type Design, type DesignFiles } from "./match.ts"

const noFiles: DesignFiles = { front_url: null, back_url: null, mockup_front_url: null, mockup_back_url: null }
const designs = new Map<string, Design>([
  ["111", { ...noFiles, front_url: "https://drive/front", color: "Black" }],
  ["555", { ...noFiles, front_url: "https://drive/f5" }],
  ["222", { ...noFiles, front_url: "https://drive/f2", color: "S ASH", note: "large" }],
  ["333", { ...noFiles, front_url: "https://drive/f3", color: "Black", note: "IN CANH TAY" }],
  ["444", { ...noFiles, front_url: "https://drive/f4", color: "zip hoodie" }],
])
const skuMap = new Map([
  [skuKeyFromLabel("Black 2XL")!, "5000BK002XL"],
  [skuKeyFromLabel("Forest Green XL")!, "5000FG000XL"],
  [skuKeyFromLabel("s ash XL")!, "18000AH000XL"],
])
const base = { ...noFiles, item_number: "111", color: "Black", size: "2XL", sku: null, status: "new" }

test("sku key ignores case, spaces and XXL vs 2XL", () => {
  assert.equal(skuKey(" BLACK ", "xxl"), skuKey("Black", "2XL"))
  assert.equal(skuKeyFromLabel("Forest Green XL"), skuKey("forest green", "XL"))
  assert.equal(skuKeyFromLabel("Black"), null)
})

test("ready when design and sku both found", () => {
  const r = resolveOrder(base, designs, skuMap)
  assert.equal(r.status, "ready")
  assert.equal(r.sku, "5000BK002XL")
  assert.equal(r.front_url, "https://drive/front")
})

test("missing design wins over missing sku", () => {
  assert.equal(resolveOrder({ ...base, item_number: "999", size: "9XL" }, designs, skuMap).status, "missing_design")
})

test("missing sku when color/size not in map", () => {
  assert.equal(resolveOrder({ ...base, color_manual: "Purple", review_ok: 1 }, designs, skuMap).status, "missing_sku")
  assert.equal(resolveOrder({ ...base, size: null }, designs, skuMap).status, "missing_sku")
})

test("manual sku and design on the order win", () => {
  const r = resolveOrder({ ...base, item_number: "999", back_url: "https://drive/manual", sku: "MANUAL" }, designs, skuMap)
  assert.equal(r.status, "ready")
  assert.equal(r.sku, "MANUAL")
  assert.equal(r.back_url, "https://drive/manual")
})

test("exported orders keep their status", () => {
  assert.equal(resolveOrder({ ...base, item_number: "999", status: "exported" }, designs, skuMap).status, "exported")
})

test("ITEM color beats the title color, large comes from the note", () => {
  const r = resolveOrder({ ...base, item_number: "222", color: "Black", size: "XL" }, designs, skuMap)
  assert.equal(r.color, "S ASH")
  assert.equal(r.sku, "18000AH000XL")
  assert.equal(r.production_config, "large")
  assert.equal(r.status, "ready")
})

test("other ITEM notes hold the order for review", () => {
  const r = resolveOrder({ ...base, item_number: "333" }, designs, skuMap)
  assert.equal(r.status, "review")
  assert.match(r.review!, /CANH TAY/)
})

test("an ITEM color SizeTT does not know holds the order for review", () => {
  const r = resolveOrder({ ...base, item_number: "444", size: "L" }, designs, skuMap)
  assert.equal(r.status, "review")
  assert.match(r.review!, /zip hoodie L/)
})

test("orders Mango rejected wait for review with the reason", () => {
  const r = resolveOrder({ ...base, mango_status: "rejected", mango_note: "ip_violation" }, designs, skuMap)
  assert.equal(r.status, "review")
  assert.equal(r.review, "Mango từ chối: ip_violation")
})

test("a person can release an order held for review", () => {
  const r = resolveOrder({ ...base, item_number: "333", review_ok: 1 }, designs, skuMap)
  assert.equal(r.review, null)
  assert.equal(r.status, "ready")
})

test("a manual normal print overrides ITEM large", () => {
  const r = resolveOrder({ ...base, item_number: "222", size: "XL", production_config: "normal" }, designs, skuMap)
  assert.equal(r.production_config, "")
})

test("no ITEM color: held for review with the title color as a suggestion", () => {
  const r = resolveOrder({ ...base, item_number: "555", color: "Charcoal" }, designs, skuMap)
  assert.equal(r.status, "review")
  assert.equal(r.sku, null)
  assert.equal(r.colorSuggestion, "Charcoal")
  assert.match(r.review!, /gợi ý: Charcoal/)
})

test("a color typed on the order is used for the SKU", () => {
  const r = resolveOrder({ ...base, item_number: "555", color: "Charcoal", color_manual: "Black" }, designs, skuMap)
  assert.equal(r.color, "Black")
  assert.equal(r.sku, "5000BK002XL")
  assert.equal(r.status, "ready")
})

test("a staff Variations color SizeTT knows wins over the ITEM color; an unknown one does not", () => {
  const r = resolveOrder({ ...base, item_number: "444", size: "XL", sheet_color: "S Ash" }, designs, skuMap)
  assert.equal(r.sku, "18000AH000XL")
  assert.equal(r.status, "ready")
  const u = resolveOrder({ ...base, item_number: "111", sheet_color: "Sw Black" }, designs, skuMap)
  assert.equal(u.color, "Black") // falls back to ITEM
})
