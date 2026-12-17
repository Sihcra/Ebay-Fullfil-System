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

export type OrderInput = DesignFiles & {
  item_number: string
  color: string | null
  size: string | null
  sku: string | null
  status: string
}

export type Resolved = DesignFiles & { sku: string | null; status: string }

// Statuses past "ready" are set by actions (export, tracking), never recomputed.
const LOCKED = new Set(["exported", "tracking", "synced"])

/** Fill design + SKU from lookups (manual values on the order win) and compute status. */
export function resolveOrder(
  order: OrderInput,
  designs: Map<string, DesignFiles>,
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
  const sku =
    order.sku || (order.color && order.size ? skuMap.get(skuKey(order.color, order.size)) ?? null : null)

  let status = order.status
  if (!LOCKED.has(status)) {
    if (!files.front_url && !files.back_url) status = "missing_design"
    else if (!sku) status = "missing_sku"
    else status = "ready"
  }
  return { ...files, sku, status }
}
