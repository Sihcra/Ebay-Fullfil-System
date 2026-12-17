"use client"

import { Badge } from "@/components/tremor/Badge"
import type { OrderView } from "@/lib/repo"
import { driveThumb, mangoLabel, mangoVariant, statusLabel, statusVariant } from "@/lib/status"

export type HoverState = { order: OrderView; top: number; left: number; above: boolean }

const CARD_HEIGHT = 340

/** Place the card under the row, or above it when the row is near the bottom of the window. */
export function hoverPosition(rect: DOMRect): Omit<HoverState, "order"> {
  const above = rect.bottom + CARD_HEIGHT > window.innerHeight
  return { top: above ? rect.top - 4 : rect.bottom + 4, left: Math.min(rect.left + 48, window.innerWidth - 440), above }
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-2">
      <dt className="text-gray-500">{label}</dt>
      <dd className="min-w-0 break-words text-gray-900">{children || <span className="text-gray-400">Không có</span>}</dd>
    </div>
  )
}

export function OrderHoverCard({ state }: { state: HoverState }) {
  const o = state.order
  const thumbs = [o.frontUrl, o.backUrl].map((u) => driveThumb(u, 160)).filter(Boolean) as string[]
  return (
    <div
      role="tooltip"
      className="pointer-events-none fixed z-50 w-[26rem] rounded-lg border border-gray-200 bg-white p-4 text-xs shadow-lg"
      style={{ top: state.top, left: state.left, transform: state.above ? "translateY(-100%)" : undefined }}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-gray-900">{o.orderId}</p>
        <Badge variant={statusVariant[o.status]}>{statusLabel[o.status]}</Badge>
      </div>
      {o.title && <p className="mb-2 text-sm text-gray-700">{o.title}</p>}
      {o.review && <p className="mb-2 rounded bg-red-50 px-2 py-1 text-red-700">{o.review}</p>}
      <div className="flex gap-3">
        <dl className="min-w-0 flex-1 space-y-1">
          <Row label="Store">{o.store}</Row>
          <Row label="Khách">{o.customer}</Row>
          <Row label="Địa chỉ">{o.address}</Row>
          <Row label="Điện thoại">{o.phone}</Row>
          <Row label="Sản phẩm">{[o.color, o.size, `SL ${o.quantity}`].filter(Boolean).join(" · ")}</Row>
          <Row label="SKU">{o.sku && <span className="font-mono">{o.sku}</span>}</Row>
          <Row label="Khổ in">{o.productionConfig === "large" ? "Lớn" : "Thường"}</Row>
          <Row label="Mango">
            {o.mangoStatus && <Badge variant={mangoVariant(o.mangoStatus)}>{mangoLabel[o.mangoStatus] ?? o.mangoStatus}</Badge>}
          </Row>
          <Row label="Tracking">{o.tracking && <span className="font-mono">{o.tracking}</span>}</Row>
        </dl>
        {thumbs.length > 0 && (
          <div className="flex shrink-0 flex-col gap-1">
            {thumbs.map((t) => (
              // eslint-disable-next-line @next/next/no-img-element -- Drive thumbnail, not a local asset
              <img key={t} src={t} alt="" referrerPolicy="no-referrer" className="size-20 rounded border border-gray-200 object-contain" />
            ))}
          </div>
        )}
      </div>
      <p className="mt-3 text-gray-500">Bấm vào dòng để xem đầy đủ và sửa đơn.</p>
    </div>
  )
}
