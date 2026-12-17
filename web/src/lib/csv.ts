// Mango upload CSV, columns exactly as the Sheet26 tab. One row per order line.
// No imports so `node --test` can run it directly.

export const MANGO_COLUMNS = [
  "order_id", "sku", "shipping_method", "is_scan_label", "speed_type", "preferred_carrier", "seller",
  "first_name", "last_name", "address_line_1", "address_line_2", "city", "state", "zip", "country", "phone",
  "quantity", "production_config", "large_prints", "special_print",
  "front_url", "mockup_front_url", "back_url", "mockup_back_url",
  "left_sleeve_url", "mockup_left_sleeve_url", "right_sleeve_url", "mockup_right_sleeve_url",
  "left_wrist_url", "right_wrist_url", "neck_label_url", "label_url", "facility", "note", "ioss_number",
] as const

export type MangoColumn = (typeof MANGO_COLUMNS)[number]
export type MangoRow = Partial<Record<MangoColumn, string | number | null>>

// Defaults seen in Sheet26 for FASTUS orders.
export const MANGO_DEFAULTS: MangoRow = { shipping_method: "standard", preferred_carrier: "auto" }

function cell(v: string | number | null | undefined): string {
  const s = v == null ? "" : String(v)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toMangoCsv(rows: MangoRow[]): string {
  const lines = [MANGO_COLUMNS.join(",")]
  for (const r of rows) {
    const full = { ...MANGO_DEFAULTS, ...r }
    lines.push(MANGO_COLUMNS.map((c) => cell(full[c])).join(","))
  }
  return lines.join("\r\n") + "\r\n"
}
