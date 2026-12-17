"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useRef, useState, useTransition } from "react"
import { Badge } from "@/components/tremor/Badge"
import { Button } from "@/components/tremor/Button"
import { Card } from "@/components/tremor/Card"
import { Input } from "@/components/tremor/Input"
import { SelectNative } from "@/components/tremor/SelectNative"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRoot,
  TableRow,
} from "@/components/tremor/Table"
import type { OrderView } from "@/lib/repo"
import { mangoLabel, mangoVariant, statusLabel, statusVariant, type OrderStatus } from "@/lib/status"
import { checkMangoAction, exportOrdersAction, pullOrdersAction } from "./actions"
import { hoverPosition, OrderHoverCard, type HoverState } from "./OrderHoverCard"

export function OrdersTable({ orders, initialStatus }: { orders: OrderView[]; initialStatus: string }) {
  const stores = useMemo(() => [...new Set(orders.map((o) => o.store))], [orders])
  const [pending, startTransition] = useTransition()
  const [pulling, startPull] = useTransition()
  const [checking, startCheck] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [status, setStatus] = useState(initialStatus)
  const [store, setStore] = useState("")
  const [q, setQ] = useState("")
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const router = useRouter()
  const [hover, setHover] = useState<HoverState | null>(null)
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const showHover = (order: OrderView, el: HTMLElement) => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current)
    hoverTimer.current = setTimeout(() => setHover({ order, ...hoverPosition(el.getBoundingClientRect()) }), 350)
  }
  const hideHover = () => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current)
    setHover(null)
  }

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return orders.filter(
      (o) =>
        (!status || o.status === status) &&
        (!store || o.store === store) &&
        (!s || [o.orderId, o.itemNumber, o.customer, o.sku ?? ""].some((v) => v.toLowerCase().includes(s))),
    )
  }, [orders, status, store, q])

  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id))

  return (
    <Card className="p-0">
      <div className="flex flex-wrap items-center gap-3 border-b border-gray-200 p-4">
        <Input
          type="search"
          placeholder="Tìm order ID, item number, khách, SKU"
          aria-label="Tìm đơn"
          className="w-72"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <SelectNative aria-label="Lọc trạng thái" className="w-44" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Mọi trạng thái</option>
          {(Object.keys(statusLabel) as OrderStatus[]).map((s) => (
            <option key={s} value={s}>
              {statusLabel[s]}
            </option>
          ))}
        </SelectNative>
        <SelectNative aria-label="Lọc store" className="w-36" value={store} onChange={(e) => setStore(e.target.value)}>
          <option value="">Mọi store</option>
          {stores.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </SelectNative>
        <div className="ml-auto flex gap-2">
          <Button
            variant="secondary"
            isLoading={pulling}
            loadingText="Đang kéo đơn..."
            onClick={() =>
              startPull(async () => {
                const res = await pullOrdersAction()
                setMessage(
                  res.ok
                    ? { ok: true, text: `Đã kéo ${res.added} đơn mới, cập nhật ${res.updated} đơn đã có${res.skipped ? `, bỏ qua ${res.skipped} dòng thiếu order number` : ""}.${res.catalogNote ? ` ${res.catalogNote}.` : ""}` }
                    : { ok: false, text: res.error },
                )
              })
            }
          >
            Kéo đơn từ sheet
          </Button>
          <Button
            variant="secondary"
            isLoading={checking}
            loadingText="Đang hỏi Mango..."
            title="Đối chiếu các đơn bán trong 7 ngày gần đây với Mango"
            onClick={() =>
              startCheck(async () => {
                const res = await checkMangoAction()
                if (!res.ok) return setMessage({ ok: false, text: res.error })
                const parts = [`Đã kiểm tra ${res.checked} đơn trong 7 ngày: ${res.onMango} đã có trên Mango`]
                if (res.tracking) parts.push(`${res.tracking} đơn có tracking mới`)
                if (res.rejected.length) parts.push(`${res.rejected.length} bị Mango từ chối (${res.rejected.join(", ")})`)
                parts.push(res.missing.length ? `${res.missing.length} chưa có trên Mango: ${res.missing.join(", ")}` : "không thiếu đơn nào")
                if (res.elsewhere) parts.push(`${res.elsewhere} đơn không có trên Mango nhưng đã có tracking (ship nơi khác)`)
                setMessage({ ok: true, text: parts.join("; ") + "." })
              })
            }
          >
            Kiểm tra Mango
          </Button>
          <Button
            disabled={selected.size === 0}
            isLoading={pending}
            loadingText="Đang xuất..."
            onClick={() =>
              startTransition(async () => {
                const res = await exportOrdersAction([...selected])
                if (res.ok) {
                  setSelected(new Set())
                  setMessage({ ok: true, text: `Đã xuất ${res.count} đơn.` })
                  window.open(`/exports/${res.id}`, "_self") // file download, not a page
                } else {
                  setMessage({ ok: false, text: res.error })
                }
              })
            }
          >
            Xuất CSV ({selected.size})
          </Button>
        </div>
      </div>
      {message && (
        <p role="status" className={`border-b border-gray-200 px-4 py-2 text-sm ${message.ok ? "text-emerald-700" : "text-red-700"}`}>
          {message.text}
        </p>
      )}

      <TableRoot>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell className="w-10 pl-4">
                <input
                  type="checkbox"
                  className="size-4 accent-blue-600"
                  aria-label="Chọn tất cả"
                  checked={allChecked}
                  onChange={() =>
                    setSelected(allChecked ? new Set() : new Set(rows.map((r) => r.id)))
                  }
                />
              </TableHeaderCell>
              <TableHeaderCell>Order ID</TableHeaderCell>
              <TableHeaderCell>Trạng thái</TableHeaderCell>
              <TableHeaderCell>Item number</TableHeaderCell>
              <TableHeaderCell>Ngày</TableHeaderCell>
              <TableHeaderCell>Store</TableHeaderCell>
              <TableHeaderCell>Khách</TableHeaderCell>
              <TableHeaderCell>Sản phẩm</TableHeaderCell>
              <TableHeaderCell className="text-right">SL</TableHeaderCell>
              <TableHeaderCell>SKU Mango</TableHeaderCell>
              <TableHeaderCell>Khổ in</TableHeaderCell>
              <TableHeaderCell>Mango</TableHeaderCell>
              <TableHeaderCell>Tracking</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={13} className="py-10 text-center text-gray-500">
                  Không có đơn nào khớp bộ lọc.
                </TableCell>
              </TableRow>
            )}
            {rows.map((o) => {
              const key = o.id
              return (
                <TableRow
                  key={key}
                  className="cursor-pointer hover:bg-gray-50"
                  onMouseEnter={(e) => showHover(o, e.currentTarget)}
                  onMouseLeave={hideHover}
                  onClick={(e) => {
                    // The checkbox and links keep their own click.
                    if ((e.target as HTMLElement).closest("input, a, button")) return
                    hideHover()
                    router.push(`/orders/${o.id}`)
                  }}
                >
                  <TableCell className="pl-4">
                    <input
                      type="checkbox"
                  className="size-4 accent-blue-600"
                      aria-label={`Chọn đơn ${o.orderId}`}
                      checked={selected.has(key)}
                      onChange={() => toggle(key)}
                    />
                  </TableCell>
                  <TableCell className="font-medium text-gray-900">
                    <Link href={`/orders/${o.id}`} className="hover:text-blue-600 hover:underline" onClick={hideHover}>
                      {o.orderId}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant[o.status]} title={o.review ?? undefined}>{statusLabel[o.status]}</Badge>
                    {o.review && <span className="mt-1 block max-w-56 truncate text-xs text-red-600">{o.review}</span>}
                  </TableCell>
                  <TableCell>{o.itemNumber}</TableCell>
                  <TableCell>{o.date}</TableCell>
                  <TableCell>{o.store}</TableCell>
                  <TableCell>{o.customer}</TableCell>
                  <TableCell className="max-w-64 truncate" title={o.title}>
                    {[o.style, o.color ?? "", o.size].filter(Boolean).join(" · ") || "Chưa rõ"}
                    {o.title && <span className="block truncate text-xs text-gray-500">{o.title}</span>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{o.quantity}</TableCell>
                  <TableCell className="font-mono text-xs">{o.sku ?? <span className="text-red-600">Chưa có</span>}</TableCell>
                  <TableCell>{o.productionConfig === "large" ? "Lớn" : "Thường"}</TableCell>
                  <TableCell>
                    {o.mangoStatus === null ? (
                      <span className="text-gray-400">Chưa kiểm tra</span>
                    ) : (
                      <Badge variant={mangoVariant(o.mangoStatus)}>{mangoLabel[o.mangoStatus] ?? o.mangoStatus}</Badge>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs" title={o.sheetStatus}>
                    {o.tracking ?? <span className="text-gray-500">Chưa có</span>}
                    {o.sheetStatus && <span className="block max-w-48 truncate font-sans text-gray-500">{o.sheetStatus}</span>}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </TableRoot>
      {hover && <OrderHoverCard state={hover} />}
    </Card>
  )
}
