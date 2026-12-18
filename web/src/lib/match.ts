// Pure matching rules: design by eBay item number, Mango SKU by color + size, order status.
// No imports so `node --test` can run it directly.

const SIZE_ALIASES: Record<string, string> = { XXL: "2XL", XXXL: "3XL", XXXXL: "4XL", XXXXXL: "5XL" }

export function normalizeSize(size: string): string {
  const s = size.trim().toUpperCase().replace(/\s+/g, "")
  return SIZE_ALIASES[s] ?? s
}

export function normalizeColor(color: string): string {
  return color.trim().toLowerCase().replace(/\s+/g, " ")
}

/** Lookup key for sku_map, e.g. ("BLACK ", "xxl") -> "black 2XL". */
export function skuKey(color: string, size: string): string {
  return `${normalizeColor(color)} ${normalizeSize(size)}`
}

/** SizeTT labels are "<color> <size>", size is the last word: "Forest Green XL". */
export function skuKeyFromLabel(label: string): string | null {
  const parts = label.trim().split(/\s+/)
  if (parts.length < 2) return null
  const size = parts.pop()!
  return skuKey(parts.join(" "), size)
}

export type DesignFiles = {
  front_url: string | null
  back_url: string | null
  mockup_front_url: string | null
  mockup_back_url: string | null
}

/** A catalog entry: files plus the shirt color and note from the ITEM tab. */
export type Design = DesignFiles & { color?: string | null; note?: string | null }

/** "large" anywhere in the ITEM note means a large print. */
export function productionConfigOf(note: string | null | undefined): string {
  return note && /\blarge\b/i.test(note) ? "large" : ""
}

/** Anything in the ITEM note besides "large" (sleeve print, other shop...) needs a person to look. */
export function reviewReason(note: string | null | undefined): string | null {
  const rest = (note ?? "").replace(/\blarge\b/gi, "").trim()
  return rest ? `ITEM ghi chú: ${note!.trim()}` : null
}

export type OrderInput = DesignFiles & {
  item_number: string
  color: string | null // guessed from the eBay title, only a suggestion
  color_manual?: string | null // typed by a person on the order page
  sheet_color?: string | null // typed by staff in their sheet's "Variations"
  size: string | null
  sku: string | null
  production_config?: string
  mango_status?: string | null
  mango_note?: string | null
  review_ok?: number | boolean | null // a person checked the order and released it
  status: string
}

export type Resolved = DesignFiles & {
  sku: string | null
  status: string
  color: string | null // color typed on the order, else the ITEM color
  colorSuggestion: string | null // color guessed from the eBay title, shown when ITEM has none
  production_config: string
  review: string | null
}

// Statuses past "ready" are set by actions (export, tracking), never recomputed. "review" is recomputed.
const LOCKED = new Set(["exported", "tracking", "synced"])

/** Fill design + SKU from lookups (manual values on the order win) and compute status. */
export function resolveOrder(
  order: OrderInput,
  designs: Map<string, Design>,
  skuMap: Map<string, string>,
): Resolved {
  const d = designs.get(order.item_number.trim())
  const pick = (k: keyof DesignFiles) => order[k] || d?.[k] || null
  const files: DesignFiles = {
    front_url: pick("front_url"),
    back_url: pick("back_url"),
    mockup_front_url: pick("mockup_front_url"),
    mockup_back_url: pick("mockup_back_url"),
  }
  // The title guess is never used on its own: a person confirms it by typing the color on the order.
  // A staff sheet's "Variations" color counts when SizeTT knows it with the order's size; otherwise ITEM's color.
  const sheetColor = order.sheet_color?.trim() || null
  const sheetColorKnown = Boolean(sheetColor && order.size && skuMap.has(skuKey(sheetColor, order.size)))
  const color = order.color_manual?.trim() || (sheetColorKnown ? sheetColor : null) || d?.color?.trim() || null
  const colorSuggestion = color ? null : order.color?.trim() || null
  const sku = order.sku || (color && order.size ? skuMap.get(skuKey(color, order.size)) ?? null : null)

  let review: string | null = null
  if (!order.review_ok) {
    if (order.mango_status === "rejected") {
      // Orders Mango rejected wait for a person to read the reason before going out again.
      review = `Mango từ chối${order.mango_note ? `: ${order.mango_note}` : ""}`
    } else if (reviewReason(d?.note)) {
      review = reviewReason(d?.note)
    } else if (!order.sku && !color) {
      review = `ITEM không ghi màu${colorSuggestion ? `, gợi ý: ${colorSuggestion}` : ""}`
    } else if (!order.sku && color && order.size && !sku) {
      // A color SizeTT does not know (zip hoodie, Old Gold...) also needs a person.
      review = `Màu "${color} ${order.size}" không có trong SizeTT`
    }
  }

  let status = order.status
  if (!LOCKED.has(status)) {
    if (!files.front_url && !files.back_url) status = "missing_design"
    else if (review) status = "review"
    else if (!sku) status = "missing_sku"
    else status = "ready"
  }
  // "normal" is a manual override of an ITEM "large"; Mango wants an empty value for a normal print.
  const production_config =
    order.production_config === "normal" ? "" : order.production_config || productionConfigOf(d?.note)
  return { ...files, sku, status, color, colorSuggestion, production_config, review }
}
