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
  design_date: string | null // yyyy-mm-dd from the DATE column, when the sheet has one
}

/** The shared ITEM has a DATE column in front (A), which moves every other column one to the right. */
export const itemOffset = (header: string[] | undefined) => ((header?.[0] ?? "").trim().toUpperCase() === "DATE" ? 1 : 0)

/** A DATE cell as yyyy-mm-dd: "2026-12-19", or "12/19/2026" as the en_US sheet shows dates. Anything else is null. */
export function sheetDate(s: string): string | null {
  const t = s.trim()
  const iso = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  const us = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  const [y, m, d] = iso ? [iso[1], iso[2], iso[3]] : us ? [us[3], us[1], us[2]] : []
  if (!y || !m || !d || Number(m) < 1 || Number(m) > 12 || Number(d) < 1 || Number(d) > 31) return null
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`
}

const isUrl = (s: string) => /^https?:\/\//i.test(s)

/**
 * ITEM columns: A item number, B front, C back, D mockup front, E note ("large" = large print), F color.
 * The shared ITEM puts DATE in front of them (see itemOffset).
 * An item number listed twice is merged; a non-empty cell in a later row wins.
 */
export function parseItemTab(values: string[][]): CatalogDesign[] {
  // Staff sheets move the columns: a header "Template" or "Color" says where they are (Tâm: D template, E color).
  const head = (values[0] ?? []).map((h) => h.trim().toLowerCase())
  const at = (name: string, fallback: number) => (head.indexOf(name) >= 0 ? head.indexOf(name) : fallback)
  const o = itemOffset(values[0])
  const noteCol = at("template", 4 + o)
  const colorCol = at("color", 5 + o)
  const out = new Map<string, CatalogDesign>()
  for (const row of values.slice(1)) {
    const cell = (i: number) => (row[i] ?? "").trim()
    const item = cell(o)
    if (!/^\d{6,}$/.test(item)) continue
    const url = (i: number) => (isUrl(cell(o + i)) ? cell(o + i) : null)
    const next: CatalogDesign = {
      item_number: item,
      front_url: url(1),
      back_url: url(2),
      mockup_front_url: url(3),
      mockup_back_url: null,
      note: cell(noteCol) || (cell(o + 3) && !isUrl(cell(o + 3)) ? cell(o + 3) : "") || null,
      color: cell(colorCol) || null,
      design_date: o ? sheetDate(cell(0)) : null,
    }
    const prev = out.get(item)
    if (!prev) {
      out.set(item, next)
      continue
    }
    for (const k of Object.keys(next) as (keyof CatalogDesign)[]) {
      if (k === "design_date" && prev.design_date && next.design_date && prev.design_date <= next.design_date) continue // earliest date wins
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
