export type OrderStatus =
  | "new"
  | "missing_design"
  | "review"
  | "missing_sku"
  | "ready"
  | "exported"
  | "tracking"
  | "synced"

export const statusLabel: Record<OrderStatus, string> = {
  new: "Mới",
  missing_design: "Thiếu design",
  review: "Cần xem xét",
  missing_sku: "Thiếu SKU",
  ready: "Sẵn sàng",
  exported: "Đã xuất CSV",
  tracking: "Có tracking",
  synced: "Đã ghi sheet",
}

export const statusVariant: Record<OrderStatus, "default" | "neutral" | "success" | "error" | "warning"> = {
  new: "neutral",
  missing_design: "error",
  review: "error",
  missing_sku: "error",
  ready: "default",
  exported: "warning",
  tracking: "success",
  synced: "success",
}

export const mangoLabel: Record<string, string> = {
  missing: "Chưa có",
  rejected: "Bị từ chối",
  processing: "Đang xử lý",
  in_production: "Đang sản xuất",
  shipped: "Đã ship",
}

export const mangoVariant = (s: string) =>
  s === "missing" || s === "rejected" ? ("error" as const) : s === "shipped" ? ("success" as const) : ("neutral" as const)

/** Drive file link -> small preview image (works when the file is shared "anyone with the link"). */
export function driveThumb(url: string | null | undefined, width = 400): string | null {
  const id = url?.match(/\/file\/d\/([\w-]+)/)?.[1] ?? url?.match(/[?&]id=([\w-]+)/)?.[1]
  return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w${width}` : null
}

/** Link to an order: /orders/{eBay order ID}, plus ?item= only when the order has more than one line. */
export const orderHref = (orderId: string, itemNumber: string, multi: boolean) =>
  `/orders/${encodeURIComponent(orderId)}${multi ? `?item=${encodeURIComponent(itemNumber)}` : ""}`
