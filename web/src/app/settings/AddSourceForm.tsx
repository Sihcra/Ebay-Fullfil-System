"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/tremor/Button"
import { Input } from "@/components/tremor/Input"
import { addSourceAction } from "./actions"

export function AddSourceForm() {
  const [link, setLink] = useState("")
  const [tab, setTab] = useState("Orders")
  const [startRow, setStartRow] = useState("")
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  return (
    <form
      className="flex flex-wrap items-center gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        startTransition(async () => {
          const res = await addSourceAction(link, tab, startRow.trim() ? Number(startRow) : null)
          setMessage(res.ok ? { ok: true, text: `Đã thêm "${res.name}".` } : { ok: false, text: res.error })
          if (res.ok) setLink("")
        })
      }}
    >
      <Input placeholder="Link Google Sheet" aria-label="Link Google Sheet" className="w-96" value={link} onChange={(e) => setLink(e.target.value)} required />
      <Input placeholder="Tên tab" aria-label="Tên tab chứa đơn" className="w-32" value={tab} onChange={(e) => setTab(e.target.value)} />
      <Input type="number" min={2} placeholder="Từ dòng" aria-label="Đọc từ dòng (để trống là từ dòng 2)" className="w-28" value={startRow} onChange={(e) => setStartRow(e.target.value)} />
      <Button type="submit" isLoading={pending} loadingText="Đang kiểm tra...">
        Thêm file
      </Button>
      {message && (
        <p role="status" className={`text-sm ${message.ok ? "text-emerald-700" : "text-red-700"}`}>
          {message.text}
        </p>
      )}
    </form>
  )
}
