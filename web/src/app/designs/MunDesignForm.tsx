"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/tremor/Button"
import { Input } from "@/components/tremor/Input"
import { driveThumb } from "@/lib/status"
import type { MunPreview } from "@/lib/munSync"
import { previewMunAction, writeMunAction } from "./actions"

const COLUMNS = ["A Item", "B Front", "C Back", "D MK_front", "E", "F Màu", "G Nguồn"]

export function MunDesignForm() {
  const [title, setTitle] = useState("")
  const [folder, setFolder] = useState("")
  const [preview, setPreview] = useState<MunPreview | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  return (
    <div className="mt-4 space-y-4">
      <form
        className="grid grid-cols-1 gap-3 md:grid-cols-[2fr_2fr_auto]"
        onSubmit={(e) => {
          e.preventDefault()
          setMessage(null)
          startTransition(async () => setPreview(await previewMunAction(title, folder)))
        }}
      >
        <Input
          placeholder="Title task Mun, ví dụ ... T shirt 840196127551-S-ASH"
          aria-label="Title task Mun"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value)
            setPreview(null)
          }}
          required
        />
        <Input
          placeholder="Link thư mục Drive của task"
          aria-label="Link thư mục Drive"
          value={folder}
          onChange={(e) => {
            setFolder(e.target.value)
            setPreview(null)
          }}
          required
        />
        <Button type="submit" variant="secondary" isLoading={pending && !preview} loadingText="Đang xem...">
          Xem trước
        </Button>
      </form>

      {preview && !preview.ok && <p className="text-sm text-red-700">{preview.error}</p>}
      {preview?.ok && (
        <div className="flex flex-wrap items-start gap-4 rounded-md border border-gray-200 p-3">
          {driveThumb(preview.fileUrl, 200) && (
            // eslint-disable-next-line @next/next/no-img-element -- Drive thumbnail, not a local asset
            <img src={driveThumb(preview.fileUrl, 200)!} alt="" referrerPolicy="no-referrer" className="size-28 rounded border border-gray-200 object-contain" />
          )}
          <div className="min-w-0 flex-1 space-y-2 text-sm">
            <p>
              Item <span className="font-mono">{preview.item_number}</span> · khổ {preview.print === "L" ? "lớn" : "thường"} · màu {preview.color} · file{" "}
              <a href={preview.fileUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                {preview.fileName}
              </a>
            </p>
            <table className="text-xs">
              <thead>
                <tr>{COLUMNS.map((c) => <th key={c} className="border border-gray-200 px-2 py-1 text-left font-medium text-gray-500">{c}</th>)}</tr>
              </thead>
              <tbody>
                <tr>{preview.row.map((v, i) => <td key={i} className="max-w-56 truncate border border-gray-200 px-2 py-1 font-mono">{v}</td>)}</tr>
              </tbody>
            </table>
            {preview.inItem ? (
              <p className="text-amber-700">Item này đã có trong ITEM, không cần ghi.</p>
            ) : (
              <Button
                isLoading={pending}
                loadingText="Đang ghi..."
                onClick={() =>
                  startTransition(async () => {
                    const res = await writeMunAction(title, folder)
                    setMessage(res.ok ? { ok: true, text: `Đã ghi vào ITEM${res.range ? ` (${res.range})` : ""}.` } : { ok: false, text: res.error })
                    if (res.ok) setPreview({ ...preview, inItem: true })
                  })
                }
              >
                Ghi dòng này vào ITEM
              </Button>
            )}
          </div>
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
