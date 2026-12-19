"use client"

import { Fragment, useEffect, useRef, useState, useTransition } from "react"
import { FileLink } from "@/components/DataTable"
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
import type { DesignListRow, DesignSort } from "@/lib/repo"
import { driveThumb } from "@/lib/status"
import { searchDesignsAction, updateDesignLinksAction } from "./tableActions"

type DesignRow = DesignListRow

const PAGE_SIZE = 50
const dateInput = "rounded-lg border border-gray-300 bg-white px-2 py-1 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-50"
const showDay = (d: string | null) => (d ? d.split("-").reverse().join("/") : "")

type Hover = { design: DesignRow; top: number; left: number; above: boolean }

const CARD_WIDTH = 480
const CARD_HEIGHT = 300

/** Same placement as the order hover card: under the row, or above it near the bottom of the window. */
function hoverPosition(rect: DOMRect): Omit<Hover, "design"> {
  const above = rect.bottom + CARD_HEIGHT > window.innerHeight
  return { top: above ? rect.top - 4 : rect.bottom + 4, left: Math.min(rect.left + 48, window.innerWidth - CARD_WIDTH - 16), above }
}

type Links = { front_url: string; back_url: string; mockup_front_url: string }

const LINK_FIELDS: { key: keyof Links; label: string }[] = [
  { key: "front_url", label: "Mặt trước (cột B)" },
  { key: "back_url", label: "Mặt sau (cột C, để trống = không in)" },
  { key: "mockup_front_url", label: "Mockup mặt trước (cột D)" },
]

/** Edit one item's links in place; saving writes them to every ITEM row of the item. */
function DesignEditor({ design, onDone }: { design: DesignRow; onDone: (saved?: Links) => void }) {
  const [v, setV] = useState<Links>({
    front_url: design.front_url ?? "",
    back_url: design.back_url ?? "",
    mockup_front_url: design.mockup_front_url ?? "",
  })
  const [error, setError] = useState<string | null>(null)
  const [saving, startSave] = useTransition()
  return (
    <div className="space-y-3 bg-gray-50 px-4 py-4">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {LINK_FIELDS.map((f) => {
          const thumb = driveThumb(v[f.key], 200)
          return (
            <label key={f.key} className="flex gap-3">
              <span className="flex size-24 shrink-0 items-center justify-center rounded border border-gray-200 bg-white">
                {thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element -- Drive thumbnail, not a local asset
                  <img src={thumb} alt="" referrerPolicy="no-referrer" className="max-h-full max-w-full object-contain" />
                ) : (
                  <span className="text-xs text-gray-400">Trống</span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="mb-1 block text-xs text-gray-500">{f.label}</span>
                <Input value={v[f.key]} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} placeholder="https://drive.google.com/file/d/..." />
              </span>
            </label>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          isLoading={saving}
          loadingText="Đang ghi ITEM..."
          onClick={() =>
            startSave(async () => {
              const res = await updateDesignLinksAction(design.item_number, v)
              if (!res.ok) return setError(res.error)
              onDone(v)
            })
          }
        >
          Lưu vào ITEM
        </Button>
        <Button variant="secondary" onClick={() => setV({ ...v, front_url: v.back_url, back_url: v.front_url })} title="Đổi link mặt trước và mặt sau cho nhau">
          Đổi trước và sau
        </Button>
        <Button variant="secondary" onClick={() => onDone()}>
          Hủy
        </Button>
        {error && <span className="text-sm text-red-700">{error}</span>}
      </div>
    </div>
  )
}

function DesignHoverCard({ state }: { state: Hover }) {
  const d = state.design
  const images = [
    { label: "Front", url: d.front_url },
    { label: "Back", url: d.back_url },
    { label: "Mockup front", url: d.mockup_front_url },
    { label: "Mockup back", url: d.mockup_back_url },
  ].filter((i) => driveThumb(i.url))
  return (
    <div
      role="tooltip"
      className="pointer-events-none fixed z-50 rounded-lg border border-gray-200 bg-white p-4 text-xs shadow-lg"
      style={{ top: state.top, left: state.left, width: CARD_WIDTH, transform: state.above ? "translateY(-100%)" : undefined }}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-gray-900">{d.item_number}</p>
        {d.color && <span className="text-gray-500">Màu {d.color}</span>}
      </div>
      {d.title && <p className="mb-3 text-sm text-gray-700">{d.title}</p>}
      {images.length === 0 ? (
        <p className="text-red-600">Chưa có ảnh design.</p>
      ) : (
        <div className="flex flex-wrap gap-3">
          {images.map((i) => (
            <figure key={i.label} className="flex flex-col items-center gap-1">
              {/* eslint-disable-next-line @next/next/no-img-element -- Drive thumbnail, not a local asset */}
              <img
                src={driveThumb(i.url, 400)!}
                alt={i.label}
                referrerPolicy="no-referrer"
                className="size-48 rounded border border-gray-200 bg-[repeating-conic-gradient(#f3f4f6_0_25%,#fff_0_50%)] bg-[length:16px_16px] object-contain"
              />
              <figcaption className="text-gray-500">{i.label}</figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  )
}

export function DesignsTable({ initial }: { initial: { rows: DesignRow[]; total: number } }) {
  const [q, setQ] = useState("")
  const [page, setPage] = useState(1)
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [sort, setSort] = useState<DesignSort>("date_desc")
  const [data, setData] = useState(initial)
  const [loading, startLoad] = useTransition()
  const first = useRef(true)
  const [hover, setHover] = useState<Hover | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const showHover = (design: DesignRow, el: HTMLElement) => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setHover({ design, ...hoverPosition(el.getBoundingClientRect()) }), 350)
  }
  const hideHover = () => {
    if (timer.current) clearTimeout(timer.current)
    setHover(null)
  }

  // Ask the server for the page whenever the search or the page changes; typing waits a moment first.
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    let stale = false
    const t = setTimeout(
      () =>
        startLoad(async () => {
          const next = await searchDesignsAction(q, page, { from, to, sort })
          if (!stale) setData(next)
        }),
      250,
    )
    return () => {
      stale = true
      clearTimeout(t)
    }
  }, [q, page, from, to, sort])

  const rows = data.rows
  const [editing, setEditing] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const pageCount = Math.max(1, Math.ceil(data.total / PAGE_SIZE))

  return (
    <Card className="p-0">
      <div className="flex flex-wrap items-center gap-3 border-b border-gray-200 p-4">
        <Input
          type="search"
          placeholder="Tìm item number, tên mẫu, màu"
          aria-label="Tìm design"
          className="w-72"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(1)
          }}
        />
        <span className="text-sm text-gray-500">Ngày design từ</span>
        <input type="date" value={from} aria-label="Ngày design từ" className={dateInput} onChange={(e) => (setFrom(e.target.value), setPage(1))} />
        <span className="text-sm text-gray-500">đến</span>
        <input type="date" value={to} aria-label="Ngày design đến" className={dateInput} onChange={(e) => (setTo(e.target.value), setPage(1))} />
        <SelectNative aria-label="Sắp xếp" className="w-44" value={sort} onChange={(e) => (setSort(e.target.value as DesignSort), setPage(1))}>
          <option value="date_desc">Ngày mới nhất trước</option>
          <option value="date_asc">Ngày cũ nhất trước</option>
          <option value="item">Theo item number</option>
        </SelectNative>
        <span className="text-sm text-gray-500">{loading ? "Đang tải..." : `${data.total} design`}</span>
      </div>
      <TableRoot>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell className="pl-4">Ngày</TableHeaderCell>
              <TableHeaderCell>Item number</TableHeaderCell>
              <TableHeaderCell>Tên mẫu</TableHeaderCell>
              <TableHeaderCell>Front</TableHeaderCell>
              <TableHeaderCell>Back</TableHeaderCell>
              <TableHeaderCell>Mockup front</TableHeaderCell>
              <TableHeaderCell>Mockup back</TableHeaderCell>
              <TableHeaderCell>Tình trạng</TableHeaderCell>
              <TableHeaderCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-gray-500">
                  {q.trim() || from || to ? "Không có design nào khớp." : "Chưa có dữ liệu."}
                </TableCell>
              </TableRow>
            )}
            {rows.map((d) => (
              <Fragment key={d.item_number}>
              <TableRow
                className="hover:bg-gray-50"
                onMouseEnter={(e) => editing !== d.item_number && showHover(d, e.currentTarget)}
                onMouseLeave={hideHover}
              >
                <TableCell className="pl-4 tabular-nums text-gray-600">{showDay(d.design_date)}</TableCell>
                <TableCell className="font-medium text-gray-900">{d.item_number}</TableCell>
                <TableCell>{d.title ?? ""}</TableCell>
                <TableCell>
                  <FileLink url={d.front_url} />
                </TableCell>
                <TableCell>{d.back_url ? <FileLink url={d.back_url} /> : <span className="text-gray-500">Không in</span>}</TableCell>
                <TableCell>
                  {d.mockup_front_url ? <FileLink url={d.mockup_front_url} /> : <span className="text-gray-500">Không có</span>}
                </TableCell>
                <TableCell>
                  {d.mockup_back_url ? <FileLink url={d.mockup_back_url} /> : <span className="text-gray-500">Không có</span>}
                </TableCell>
                <TableCell>
                  {d.front_url || d.back_url ? <Badge variant="success">Đủ file in</Badge> : <Badge variant="error">Thiếu file in</Badge>}
                  {saved === d.item_number && <span className="ml-2 text-xs text-emerald-700">Đã ghi ITEM</span>}
                </TableCell>
                <TableCell className="pr-4 text-right">
                  <button
                    type="button"
                    className="text-sm text-blue-600 hover:underline"
                    onClick={() => {
                      hideHover()
                      setEditing(editing === d.item_number ? null : d.item_number)
                    }}
                  >
                    {editing === d.item_number ? "Đóng" : "Sửa"}
                  </button>
                </TableCell>
              </TableRow>
              {editing === d.item_number && (
                <TableRow>
                  <TableCell colSpan={9} className="p-0">
                    <DesignEditor
                      design={d}
                      onDone={(links) => {
                        setEditing(null)
                        if (!links) return
                        const clean = (u: string) => u.trim() || null
                        setData((prev) => ({
                          ...prev,
                          rows: prev.rows.map((r) =>
                            r.item_number === d.item_number
                              ? { ...r, front_url: clean(links.front_url), back_url: clean(links.back_url), mockup_front_url: clean(links.mockup_front_url) }
                              : r,
                          ),
                        }))
                        setSaved(d.item_number)
                      }}
                    />
                  </TableCell>
                </TableRow>
              )}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </TableRoot>
      <div className="flex flex-wrap items-center gap-3 border-t border-gray-200 px-4 py-3 text-sm text-gray-600">
        <span>
          {data.total === 0 ? "0 design" : `${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, data.total)} / ${data.total} design`}
        </span>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="secondary" disabled={loading || page <= 1} onClick={() => setPage(1)}>
            Đầu
          </Button>
          <Button variant="secondary" disabled={loading || page <= 1} onClick={() => setPage(page - 1)}>
            Trước
          </Button>
          <span className="tabular-nums">
            Trang {page} / {pageCount}
          </span>
          <Button variant="secondary" disabled={loading || page >= pageCount} onClick={() => setPage(page + 1)}>
            Sau
          </Button>
          <Button variant="secondary" disabled={loading || page >= pageCount} onClick={() => setPage(pageCount)}>
            Cuối
          </Button>
        </div>
      </div>
      {hover && <DesignHoverCard state={hover} />}
    </Card>
  )
}
