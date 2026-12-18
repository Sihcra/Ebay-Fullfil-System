"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useRef, useState, useTransition } from "react"
import { Badge } from "@/components/tremor/Badge"
import { Button } from "@/components/tremor/Button"
import { Card } from "@/components/tremor/Card"
import { Input } from "@/components/tremor/Input"
import { SelectNative } from "@/components/tremor/SelectNative"
import { RiArrowDownSLine, RiDownloadCloud2Line, RiFileDownloadLine, RiFilter3Line, RiShieldCheckLine } from "@remixicon/react"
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
import { mangoLabel, mangoVariant, orderHref, statusLabel, statusVariant, type OrderStatus } from "@/lib/status"
import { checkMangoAction, exportOrdersAction, pullOrdersAction } from "./actions"
import { hoverPosition, OrderHoverCard, type HoverState } from "./OrderHoverCard"

// Compact, borderless-looking selects so the filter row reads as one quiet strip.
const filterSelect = "w-auto border-gray-200 bg-gray-50 py-1.5 text-xs shadow-none hover:bg-gray-100 sm:text-xs"

export function OrdersTable({
  orders,
  sources,
  initialStatus,
}: {
  orders: OrderView[]
  sources: { id: number; name: string }[]
  initialStatus: string
}) {
  const stores = useMemo(() => [...new Set(orders.map((o) => o.store))], [orders])
  const [pending, startTransition] = useTransition()
  const [pulling, startPull] = useTransition()
  const [checking, startCheck] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [status, setStatus] = useState(initialStatus)
  const [store, setStore] = useState("")
  const [source, setSource] = useState("")
  const [pullMenu, setPullMenu] = useState(false)
  const pull = (sourceId?: number) => {
    setPullMenu(false)
    startPull(async () => {
      const res = await pullOrdersAction(sourceId)
      setMessage(
        res.ok
          ? { ok: true, text: `Đã kéo ${res.added} đơn mới, cập nhật ${res.updated} đơn đã có${res.skipped ? `, bỏ qua ${res.skipped} dòng thiếu order number` : ""}${res.waiting ? `, ${res.waiting} đơn đang chờ địa chỉ trong SOLD EBAY` : ""}.${res.catalogNote ? ` ${res.catalogNote}.` : ""}` }
          : { ok: false, text: res.error },
      )
    })
  }
  const [q, setQ] = useState("")
  const [sort, setSort] = useState<"newest" | "oldest">("newest")
  const [pageSize, setPageSize] = useState(50)
  const [page, setPage] = useState(1)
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

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    const dir = sort === "newest" ? -1 : 1
    return orders
      .filter(
        (o) =>
          (!status || o.status === status) &&
          (!store || o.store === store) &&
          (!source || o.source === source) &&
          (!s || [o.orderId, o.itemNumber, o.customer, o.sku ?? ""].some((v) => v.toLowerCase().includes(s))),
      )
      .sort((a, b) => dir * (a.date.localeCompare(b.date) || a.id - b.id))
  }, [orders, status, store, source, q, sort])
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  // Orders with several lines need ?item= to say which line the link opens.
  const lineCount = useMemo(() => {
    const n = new Map<string, number>()
    for (const o of orders) n.set(o.orderId, (n.get(o.orderId) ?? 0) + 1)
    return n
  }, [orders])
  const rows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  // Any change to the filters starts again from the first page.
  const resetPage = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setPage(1)
  }

  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id))
  const allFilteredChecked = filtered.length > 0 && filtered.every((r) => selected.has(r.id))

  return (
    <Card className="p-0">
      <div className="space-y-3 border-b border-gray-200 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="search"
            placeholder="Tìm order ID, item number, khách, SKU"
            aria-label="Tìm đơn"
            className="w-full sm:max-w-sm"
            value={q}
            onChange={(e) => resetPage(setQ)(e.target.value)}
          />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {/* One split button: the main part pulls every sheet, the arrow opens a menu to pull one person's sheet. */}
            <div
              className="relative flex"
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setPullMenu(false)
              }}
              onKeyDown={(e) => e.key === "Escape" && setPullMenu(false)}
            >
              <Button
                variant="secondary"
                className="rounded-r-none"
                isLoading={pulling}
                loadingText="Đang kéo đơn..."
                title="Kéo đơn mới từ tất cả sheet"
                onClick={() => pull()}
              >
                <RiDownloadCloud2Line className="size-4" aria-hidden="true" />
                Kéo đơn
              </Button>
              <Button
                variant="secondary"
                className="-ml-px rounded-l-none px-2"
                disabled={pulling}
                aria-label="Chỉ kéo đơn của một người"
                aria-haspopup="menu"
                aria-expanded={pullMenu}
                onClick={() => setPullMenu((v) => !v)}
              >
                <RiArrowDownSLine className="size-4" aria-hidden="true" />
              </Button>
              {pullMenu && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-20 mt-1 min-w-44 rounded-lg border border-gray-200 bg-white p-1 shadow-lg dark:border-gray-800 dark:bg-gray-950"
                >
                  {sources.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      role="menuitem"
                      className="block w-full whitespace-nowrap rounded-md px-3 py-1.5 text-left text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-900"
                      onClick={() => pull(s.id)}
                    >
                      Chỉ kéo {s.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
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
              <RiShieldCheckLine className="size-4" aria-hidden="true" />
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
              <RiFileDownloadLine className="size-4" aria-hidden="true" />
              Xuất CSV ({selected.size})
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RiFilter3Line className="size-4 text-gray-400" aria-hidden="true" />
          <SelectNative aria-label="Lọc trạng thái" className={filterSelect} value={status} onChange={(e) => resetPage(setStatus)(e.target.value)}>
            <option value="">Mọi trạng thái</option>
            {(Object.keys(statusLabel) as OrderStatus[]).map((s) => (
              <option key={s} value={s}>
                {statusLabel[s]}
              </option>
            ))}
          </SelectNative>
          <SelectNative aria-label="Lọc theo người" className={filterSelect} value={source} onChange={(e) => resetPage(setSource)(e.target.value)}>
            <option value="">Đơn của mọi người</option>
            {sources.map((s) => (
              <option key={s.id}>{s.name}</option>
            ))}
          </SelectNative>
          <SelectNative aria-label="Lọc store" className={filterSelect} value={store} onChange={(e) => resetPage(setStore)(e.target.value)}>
            <option value="">Mọi store</option>
            {stores.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </SelectNative>
          <SelectNative
            aria-label="Sắp xếp theo ngày"
            className={filterSelect}
            value={sort}
            onChange={(e) => resetPage(setSort)(e.target.value as "newest" | "oldest")}
          >
            <option value="newest">Mới nhất trước</option>
            <option value="oldest">Cũ nhất trước</option>
          </SelectNative>
          {(status || source || store || q) && (
            <button
              type="button"
              className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
              onClick={() => {
                setStatus("")
                setSource("")
                setStore("")
                setQ("")
                setPage(1)
              }}
            >
              Xóa lọc
            </button>
          )}
          <span className="ml-auto text-xs text-gray-500 tabular-nums">{filtered.length} đơn</span>
        </div>
      </div>
      {message && (
        <p role="status" className={`border-b border-gray-200 px-4 py-2 text-sm ${message.ok ? "text-emerald-700" : "text-red-700"}`}>
          {message.text}
        </p>
      )}

      {allChecked && !allFilteredChecked && (
        <p className="border-b border-gray-200 bg-blue-50 px-4 py-2 text-sm text-gray-700">
          Đã chọn {rows.length} đơn ở trang này.{" "}
          <button type="button" className="font-medium text-blue-600 hover:underline" onClick={() => setSelected(new Set(filtered.map((r) => r.id)))}>
            Chọn tất cả {filtered.length} đơn khớp bộ lọc
          </button>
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
                  title="Chọn hoặc bỏ chọn các đơn ở trang này"
                  onChange={() =>
                    setSelected((prev) => {
                      const next = new Set(prev)
                      for (const r of rows) {
                        if (allChecked) next.delete(r.id)
                        else next.add(r.id)
                      }
                      return next
                    })
                  }
                />
              </TableHeaderCell>
              <TableHeaderCell>Order ID</TableHeaderCell>
              <TableHeaderCell>Trạng thái</TableHeaderCell>
              <TableHeaderCell>Item number</TableHeaderCell>
              <TableHeaderCell>Ngày</TableHeaderCell>
              <TableHeaderCell>Người</TableHeaderCell>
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
                <TableCell colSpan={14} className="py-10 text-center text-gray-500">
                  Không có đơn nào khớp bộ lọc.
                </TableCell>
              </TableRow>
            )}
            {rows.map((o) => {
              const key = o.id
              return (
                <TableRow
                  key={key}
                  // Orange = the buyer left a note at checkout; open the order to read it.
                  className={
                    o.buyerNote
                      ? "cursor-pointer bg-orange-50 hover:bg-orange-100 dark:bg-orange-500/10 dark:hover:bg-orange-500/20"
                      : "cursor-pointer hover:bg-gray-50"
                  }
                  title={o.buyerNote ? `Ghi chú của khách: ${o.buyerNote}` : undefined}
                  onMouseEnter={(e) => showHover(o, e.currentTarget)}
                  onMouseLeave={hideHover}
                  onClick={(e) => {
                    // The checkbox and links keep their own click.
                    if ((e.target as HTMLElement).closest("input, a, button")) return
                    hideHover()
                    router.push(orderHref(o.orderId, o.itemNumber, (lineCount.get(o.orderId) ?? 0) > 1))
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
                    <Link href={orderHref(o.orderId, o.itemNumber, (lineCount.get(o.orderId) ?? 0) > 1)} className="hover:text-blue-600 hover:underline" onClick={hideHover}>
                      {o.orderId}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant[o.status]} title={o.review ?? undefined}>{statusLabel[o.status]}</Badge>
                    {o.review && <span className="mt-1 block max-w-56 truncate text-xs text-red-600">{o.review}</span>}
                    {o.buyerNote && <span className="mt-1 block max-w-56 truncate text-xs text-orange-600">Khách ghi chú: {o.buyerNote}</span>}
                  </TableCell>
                  <TableCell>{o.itemNumber}</TableCell>
                  <TableCell>{o.date}</TableCell>
                  <TableCell>{o.source}</TableCell>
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
      <div className="flex flex-wrap items-center gap-3 border-t border-gray-200 px-4 py-3 text-sm text-gray-600">
        <span>
          {filtered.length === 0
            ? "0 đơn"
            : `${(currentPage - 1) * pageSize + 1}–${Math.min(currentPage * pageSize, filtered.length)} / ${filtered.length} đơn`}
          {selected.size > 0 && ` · đã chọn ${selected.size}`}
        </span>
        <SelectNative
          aria-label="Số đơn mỗi trang"
          className="w-32"
          value={pageSize}
          onChange={(e) => resetPage(setPageSize)(Number(e.target.value))}
        >
          {[25, 50, 100, 200].map((n) => (
            <option key={n} value={n}>
              {n} / trang
            </option>
          ))}
        </SelectNative>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="secondary" disabled={currentPage <= 1} onClick={() => setPage(1)}>
            Đầu
          </Button>
          <Button variant="secondary" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>
            Trước
          </Button>
          <span className="tabular-nums">
            Trang {currentPage} / {pageCount}
          </span>
          <Button variant="secondary" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>
            Sau
          </Button>
          <Button variant="secondary" disabled={currentPage >= pageCount} onClick={() => setPage(pageCount)}>
            Cuối
          </Button>
        </div>
      </div>
      {hover && <OrderHoverCard state={hover} />}
    </Card>
  )
}
