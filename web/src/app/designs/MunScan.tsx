"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/tremor/Button"
import { driveThumb } from "@/lib/status"
import type { MunCandidate } from "@/lib/munSync"
import { findMunAction, writeMunTasksAction } from "./actions"

export function MunScan() {
  const [list, setList] = useState<MunCandidate[] | null>(null)
  const [scanned, setScanned] = useState(0)
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startTransition] = useTransition()
  const ready = list?.filter((c) => c.ok && !c.inItem) ?? []

  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          isLoading={pending && !list}
          loadingText="Đang tìm trên Mun (khoảng 1 phút)..."
          onClick={() =>
            startTransition(async () => {
              setMessage(null)
              const res = await findMunAction()
              if (!res.ok) return setMessage({ ok: false, text: res.error })
              setList(res.candidates)
              setScanned(res.scanned)
              setChosen(new Set(res.candidates.filter((c) => c.ok && !c.inItem).map((c) => c.taskId)))
            })
          }
        >
          Tìm design mới trên Mun
        </Button>
        {list && ready.length > 0 && (
          <Button
            isLoading={pending && Boolean(list)}
            loadingText="Đang ghi..."
            disabled={chosen.size === 0}
            onClick={() =>
              startTransition(async () => {
                const res = await writeMunTasksAction([...chosen])
                setMessage(res.ok ? { ok: true, text: `Đã ghi ${res.written} dòng vào ITEM${res.range ? ` (${res.range})` : ""}.` } : { ok: false, text: res.error })
                if (res.ok) {
                  setList((l) => l?.map((c) => (c.ok && chosen.has(c.taskId) ? { ...c, inItem: true } : c)) ?? null)
                  setChosen(new Set())
                }
              })
            }
          >
            Ghi {chosen.size} dòng đã chọn vào ITEM
          </Button>
        )}
      </div>
      {list && (
        <p className="text-sm text-gray-500">
          Đã xem {scanned} task Review và Done trong 60 ngày qua. {list.length} task có item chưa nằm trong ITEM.
        </p>
      )}
      {list && list.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-gray-500">
              <tr>
                <th className="p-2" />
                <th className="p-2">File</th>
                <th className="p-2">Item</th>
                <th className="p-2">Khổ</th>
                <th className="p-2">Màu</th>
                <th className="p-2">Đơn đang chờ</th>
                <th className="p-2">Task Mun</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {list.map((c) => (
                <tr key={c.taskId} className="align-top">
                  <td className="p-2">
                    {c.ok && !c.inItem && (
                      <input
                        type="checkbox"
                        aria-label={`Chọn item ${c.item_number}`}
                        className="size-4 accent-blue-600"
                        checked={chosen.has(c.taskId)}
                        onChange={(e) =>
                          setChosen((s) => {
                            const n = new Set(s)
                            if (e.target.checked) n.add(c.taskId)
                            else n.delete(c.taskId)
                            return n
                          })
                        }
                      />
                    )}
                  </td>
                  <td className="p-2">
                    {c.ok ? (
                      <a href={c.fileUrl} target="_blank" rel="noreferrer" className="block w-16">
                        {/* eslint-disable-next-line @next/next/no-img-element -- Drive thumbnail, not a local asset */}
                        <img src={driveThumb(c.fileUrl, 120) ?? ""} alt={c.fileName} referrerPolicy="no-referrer" className="size-16 rounded border border-gray-200 object-contain" />
                      </a>
                    ) : (
                      <span className="text-red-700">{c.error}</span>
                    )}
                  </td>
                  <td className="p-2 font-mono">{c.item_number}</td>
                  <td className="p-2">{c.ok ? (c.print === "L" ? "Lớn" : "Thường") : ""}</td>
                  <td className="p-2">{c.ok ? c.color : ""}</td>
                  <td className="p-2">{c.orders || ""}</td>
                  <td className="p-2 text-xs text-gray-500">
                    <span className="block max-w-md truncate" title={c.title}>{c.title}</span>
                    {c.taskStatus === "review" ? "Review" : "Done"} · {c.created}
                    {c.ok && c.inItem && <span className="ml-2 text-emerald-700">Đã ghi</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {message && (
        <p role="status" className={`text-sm ${message.ok ? "text-emerald-700" : "text-red-700"}`}>
          {message.text}
        </p>
      )}
    </div>
  )
}
