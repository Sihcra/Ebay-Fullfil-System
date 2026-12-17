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
  color: string | null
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
  color: string | null // ITEM color, else the color guessed from the eBay title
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
  const color = d?.color?.trim() || order.color
  const sku = order.sku || (color && order.size ? skuMap.get(skuKey(color, order.size)) ?? null : null)
  // Orders Mango rejected wait for a person to read the reason before going out again.
  const rejected = order.mango_status === "rejected" ? `Mango từ chối${order.mango_note ? `: ${order.mango_note}` : ""}` : null
  const review = order.review_ok
    ? null
    : rejected ??
    reviewReason(d?.note) ??
    // A color written in ITEM that SizeTT does not know (zip hoodie, Old Gold...) also needs a person.
    (!order.sku && d?.color?.trim() && order.size && !sku ? `Màu "${d.color.trim()} ${order.size}" không có trong SizeTT` : null)

  let status = order.status
  if (!LOCKED.has(status)) {
    if (!files.front_url && !files.back_url) status = "missing_design"
    else if (review) status = "review"
    else if (!sku) status = "missing_sku"
    else status = "ready"
  }
  return { ...files, sku, status, color, // "normal" is a manual override of an ITEM "large"; Mango wants an empty value for a normal print.
    production_config:
      order.production_config === "normal" ? "" : order.production_config || productionConfigOf(d?.note), review }
}
