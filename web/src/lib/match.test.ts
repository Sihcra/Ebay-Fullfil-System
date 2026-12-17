import { test } from "node:test"
import assert from "node:assert/strict"
import { resolveOrder, skuKey, skuKeyFromLabel, type DesignFiles } from "./match.ts"

const noFiles: DesignFiles = { front_url: null, back_url: null, mockup_front_url: null, mockup_back_url: null }
const designs = new Map<string, DesignFiles>([["111", { ...noFiles, front_url: "https://drive/front" }]])
const skuMap = new Map([
  [skuKeyFromLabel("Black 2XL")!, "5000BK002XL"],
  [skuKeyFromLabel("Forest Green XL")!, "5000FG000XL"],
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
  assert.equal(resolveOrder({ ...base, color: "Purple" }, designs, skuMap).status, "missing_sku")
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
