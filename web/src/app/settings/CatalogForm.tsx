"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/tremor/Button"
import { Input } from "@/components/tremor/Input"
import { setCatalogSheetAction } from "./actions"

export function CatalogForm({ current }: { current: string | null }) {
  const [link, setLink] = useState(current ? `https://docs.google.com/spreadsheets/d/${current}` : "")
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  return (
    <form
      className="mt-4 flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        startTransition(async () => {
          const res = await setCatalogSheetAction(link)
          setMessage(
            res.ok
              ? { ok: true, text: `Đã nhập từ "${res.name}": ${res.designs} item, ${res.skus} mã SKU.` }
              : { ok: false, text: res.error },
          )
        })
      }}
    >
      <Input placeholder="Link sheet có tab ITEM và SizeTT" aria-label="Link sheet ITEM và SizeTT" value={link} onChange={(e) => setLink(e.target.value)} required />
      <Button type="submit" className="self-start" isLoading={pending} loadingText="Đang nhập...">
        {current ? "Nhập lại ITEM/SizeTT" : "Lưu và nhập"}
      </Button>
      {message && (
        <p role="status" className={`text-sm ${message.ok ? "text-emerald-700" : "text-red-700"}`}>
          {message.text}
        </p>
      )}
    </form>
  )
}
