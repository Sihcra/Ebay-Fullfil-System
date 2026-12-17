export type OrderStatus =
  | "new"
  | "missing_design"
  | "missing_sku"
  | "ready"
  | "exported"
  | "tracking"
  | "synced"

export const statusLabel: Record<OrderStatus, string> = {
  new: "Mới",
  missing_design: "Thiếu design",
  missing_sku: "Thiếu SKU",
  ready: "Sẵn sàng",
  exported: "Đã xuất CSV",
  tracking: "Có tracking",
  synced: "Đã ghi sheet",
}

export const statusVariant: Record<OrderStatus, "default" | "neutral" | "success" | "error" | "warning"> = {
  new: "neutral",
  missing_design: "error",
  missing_sku: "error",
  ready: "default",
  exported: "warning",
  tracking: "success",
  synced: "success",
}
