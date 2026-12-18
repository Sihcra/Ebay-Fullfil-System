// Parse the design catalog (tab ITEM) and the Mango SKU table (tab SizeTT) of the original fulfill sheet.
// Only imports match.ts (which has no imports) so `node --test` can run it directly.
import { skuKeyFromLabel } from "./match.ts"
export { productionConfigOf, reviewReason } from "./match.ts"

export type CatalogDesign = {
  item_number: string
  front_url: string | null
  back_url: string | null
  mockup_front_url: string | null
  mockup_back_url: string | null
  color: string | null // shirt color as written in ITEM column F, e.g. "S ASH"
  note: string | null // ITEM column E: "large" or a free note such as "IN CANH TAY"
}

const isUrl = (s: string) => /^https?:\/\//i.test(s)

/**
 * ITEM columns: A item number, B front, C back, D mockup front, E note ("large" = large print), F color.
 * An item number listed twice is merged; a non-empty cell in a later row wins.
 */
export function parseItemTab(values: string[][]): CatalogDesign[] {
  // Staff sheets move the columns: a header "Template" or "Color" says where they are (Tâm: D template, E color).
  const head = (values[0] ?? []).map((h) => h.trim().toLowerCase())
  const at = (name: string, fallback: number) => (head.indexOf(name) >= 0 ? head.indexOf(name) : fallback)
  const noteCol = at("template", 4)
  const colorCol = at("color", 5)
  const out = new Map<string, CatalogDesign>()
  for (const row of values.slice(1)) {
    const cell = (i: number) => (row[i] ?? "").trim()
    const item = cell(0)
    if (!/^\d{6,}$/.test(item)) continue
    const url = (i: number) => (isUrl(cell(i)) ? cell(i) : null)
    const next: CatalogDesign = {
      item_number: item,
      front_url: url(1),
      back_url: url(2),
      mockup_front_url: url(3),
      mockup_back_url: null,
      note: cell(noteCol) || (cell(3) && !isUrl(cell(3)) ? cell(3) : "") || null,
      color: cell(colorCol) || null,
    }
    const prev = out.get(item)
    if (!prev) {
      out.set(item, next)
      continue
    }
    for (const k of Object.keys(next) as (keyof CatalogDesign)[]) {
      if (next[k]) (prev as Record<string, string | null>)[k] = next[k]
    }
  }
  return [...out.values()]
}

export type SkuRow = { key: string; label: string; sku: string }

/** SizeTT: column A "<color> <size>" label, column B Mango SKU. First row for a label wins. */
export function parseSizeTab(values: string[][]): SkuRow[] {
  const out = new Map<string, SkuRow>()
  for (const row of values) {
    const label = (row[0] ?? "").trim()
    const sku = (row[1] ?? "").trim()
    if (!label || !/^[0-9A-Z]{6,}$/i.test(sku)) continue
    const key = skuKeyFromLabel(label)
    if (key && !out.has(key)) out.set(key, { key, label, sku: sku.toUpperCase() })
  }
  return [...out.values()]
}
