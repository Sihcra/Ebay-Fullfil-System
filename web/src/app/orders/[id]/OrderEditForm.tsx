"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/tremor/Button"
import { Input } from "@/components/tremor/Input"
import { SelectNative } from "@/components/tremor/SelectNative"
import { updateOrderAction } from "../actions"

type Values = {
  first_name: string
  last_name: string
  phone: string
  address1: string
  address2: string
  city: string
  state: string
  zip: string
  country: string
  size: string
  quantity: string
  color_manual: string
  sku: string
  production_config: string
  front_url: string
  back_url: string
  mockup_front_url: string
  mockup_back_url: string
  note: string
  review_ok: boolean
}

type TextKey = Exclude<keyof Values, "review_ok" | "production_config">

const GROUPS: { title: string; fields: { key: TextKey; label: string; wide?: boolean }[] }[] = [
  {
    title: "Khách và địa chỉ",
    fields: [
      { key: "first_name", label: "Tên" },
      { key: "last_name", label: "Họ" },
      { key: "phone", label: "Điện thoại" },
      { key: "address1", label: "Địa chỉ 1", wide: true },
      { key: "address2", label: "Địa chỉ 2", wide: true },
      { key: "city", label: "Thành phố" },
      { key: "state", label: "Bang" },
      { key: "zip", label: "Zip" },
      { key: "country", label: "Quốc gia (mã 2 chữ, ví dụ US)" },
    ],
  },
  {
    title: "Sản phẩm",
    fields: [
      { key: "color_manual", label: "Màu áo (để trống = theo ITEM)" },
      { key: "size", label: "Size" },
      { key: "quantity", label: "Số lượng" },
      { key: "sku", label: "SKU Mango (để trống = theo SizeTT)" },
    ],
  },
  {
    title: "Design (để trống = theo ITEM)",
    fields: [
      { key: "front_url", label: "Link mặt trước", wide: true },
      { key: "back_url", label: "Link mặt sau", wide: true },
      { key: "mockup_front_url", label: "Mockup mặt trước", wide: true },
      { key: "mockup_back_url", label: "Mockup mặt sau", wide: true },
    ],
  },
]

export function OrderEditForm({
  id,
  initial,
  fallback,
  canRelease,
  suggestedColor,
  pendingItem,
}: {
  id: number
  initial: Values
  fallback: Partial<Record<TextKey, string>>
  canRelease: boolean
  suggestedColor: string | null // guessed from the eBay title when ITEM has no color
  pendingItem: boolean // the order has design links ITEM does not have yet
}) {
  const [values, setValues] = useState(initial)
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const set = <K extends keyof Values>(k: K, v: Values[K]) => setValues((prev) => ({ ...prev, [k]: v }))

  // Send only what changed, so a save never overwrites fields nobody touched.
  const changed = (Object.keys(values) as (keyof Values)[]).filter((k) => values[k] !== initial[k])

  return (
    <form
      className="mt-4 space-y-6"
      onSubmit={(e) => {
        e.preventDefault()
        if (changed.length === 0 && !pendingItem) return setMessage({ ok: false, text: "Chưa thay đổi gì." })
        startTransition(async () => {
          const res = await updateOrderAction(id, Object.fromEntries(changed.map((k) => [k, values[k]])))
          setMessage(res.ok ? { ok: true, text: `Đã lưu.${"note" in res && res.note ? ` ${res.note}` : ""}` } : { ok: false, text: res.error })
        })
      }}
    >
      {GROUPS.map((g) => (
        <fieldset key={g.title}>
          <legend className="mb-2 text-sm font-medium text-gray-700">{g.title}</legend>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {g.fields.map((f) => (
              <label key={f.key} className={f.wide ? "md:col-span-3" : undefined}>
                <span className="mb-1 block text-xs text-gray-500">{f.label}</span>
                <Input
                  value={values[f.key]}
                  placeholder={fallback[f.key] || undefined}
                  inputMode={f.key === "quantity" ? "numeric" : undefined}
                  onChange={(e) => set(f.key, e.target.value)}
                />
                {f.key === "color_manual" && suggestedColor && !values.color_manual && (
                  <button
                    type="button"
                    className="mt-1 text-xs text-blue-600 hover:underline"
                    onClick={() => set("color_manual", suggestedColor)}
                  >
                    Dùng màu gợi ý: {suggestedColor}
                  </button>
                )}
              </label>
            ))}
            {g.title === "Sản phẩm" && (
              <label>
                <span className="mb-1 block text-xs text-gray-500">Khổ in</span>
                <SelectNative value={values.production_config} onChange={(e) => set("production_config", e.target.value)}>
                  <option value="">Theo ITEM</option>
                  <option value="normal">Thường</option>
                  <option value="large">Lớn</option>
                </SelectNative>
              </label>
            )}
          </div>
        </fieldset>
      ))}

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-gray-700">Ghi chú</span>
        <textarea
          className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
          rows={2}
          value={values.note}
          onChange={(e) => set("note", e.target.value)}
        />
      </label>

      {canRelease && (
        <label className="flex items-center gap-2 text-sm text-gray-900">
          <input
            type="checkbox"
            className="size-4 accent-blue-600"
            checked={values.review_ok}
            onChange={(e) => set("review_ok", e.target.checked)}
          />
          Đã xem xét xong, cho phép xuất CSV
        </label>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" isLoading={pending} loadingText="Đang lưu..." disabled={changed.length === 0 && !pendingItem}>
          Lưu thay đổi
        </Button>
        {pendingItem && changed.length === 0 && !message && (
          <p className="text-sm text-amber-700">Link design của đơn này chưa có trong ITEM. Bấm Lưu thay đổi để ghi vào ITEM.</p>
        )}
        {message && (
          <p role="status" className={`text-sm ${message.ok ? "text-emerald-700" : "text-red-700"}`}>
            {message.text}
          </p>
        )}
      </div>
    </form>
  )
}
