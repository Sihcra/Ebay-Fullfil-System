"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/tremor/Button"
import { driveThumb } from "@/lib/status"
import type { MunCandidate } from "@/lib/munSync"
import { findMunAction, writeMunPickedAction, writeMunTasksAction } from "./actions"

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
                    ) : "pick" in c ? (
                      <PickFiles candidate={c} />
                    ) : (
                      <span className="text-red-700">{c.error}</span>
                    )}
                  </td>
                  <td className="p-2 font-mono">{c.item_number}</td>
                  <td className="p-2">{c.ok || "pick" in c ? (c.print === "L" ? "Lớn" : "Thường") : ""}</td>
                  <td className="p-2">{c.ok || "pick" in c ? c.color : ""}</td>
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

type Pick = Extract<MunCandidate, { pick: true }>

/** Two-sided task: staff choose which file is the front and which the back, then save the row. */
function PickFiles({ candidate: c }: { candidate: Pick }) {
  const [front, setFront] = useState("")
  const [back, setBack] = useState("")
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startTransition] = useTransition()
  if (result?.ok) return <span className="text-emerald-700">{result.text}</span>
  const select = (label: string, value: string, set: (v: string) => void) => (
    <label className="flex items-center gap-2 text-xs">
      <span className="w-16 text-gray-500">{label}</span>
      <select className="max-w-72 rounded border border-gray-300 px-2 py-1" value={value} onChange={(e) => set(e.target.value)}>
        <option value="">{label === "Mặt sau" ? "Không in mặt sau" : "Chọn file"}</option>
        {c.files.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
            {f.size ? ` (${f.size})` : ""}
          </option>
        ))}
      </select>
      {value && (
        <a href={`https://drive.google.com/file/d/${value}/view`} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
          Xem
        </a>
      )}
    </label>
  )
  return (
    <div className="w-96 space-y-1">
      <p className="text-amber-700">{c.error}</p>
      {select("Mặt trước", front, setFront)}
      {c.twoSided && select("Mặt sau", back, setBack)}
      <Button
        variant="secondary"
        className="mt-1"
        disabled={!front}
        isLoading={pending}
        loadingText="Đang lưu..."
        onClick={() =>
          startTransition(async () => {
            const res = await writeMunPickedAction(c.taskId, front, back)
            setResult(res.ok ? { ok: true, text: `Đã lưu vào ITEM${res.range ? ` (${res.range})` : ""}.` } : { ok: false, text: res.error })
          })
        }
      >
        Lưu vào ITEM
      </Button>
      {result && !result.ok && <p className="text-red-700">{result.text}</p>}
    </div>
  )
}
