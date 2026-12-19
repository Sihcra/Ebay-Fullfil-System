"use client"

import { createContext, useContext, useEffect, useMemo, useRef, useState, useTransition } from "react"
import { RiArrowDownSLine, RiCheckLine, RiSearchLine } from "@remixicon/react"
import { Button } from "@/components/tremor/Button"
import { saveOrderColorAction } from "../actions"

type Ctx = {
  colors: string[]
  saved: string // color the order uses now ("" = none)
  inItem: boolean // ITEM column F already holds a color; when false a guessed color still needs saving
  suggestion: string | null
  picked: string
  setPicked: (c: string) => void
  message: { ok: boolean; text: string } | null
  save: () => void
  saving: boolean
}

const ColorCtx = createContext<Ctx | null>(null)
const useColor = () => {
  const c = useContext(ColorCtx)
  if (!c) throw new Error("OrderColorProvider missing")
  return c
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Holds the color picked in the product card so the Save button in the page header can save it. */
export function OrderColorProvider({
  orderId,
  colors,
  saved,
  inItem,
  suggestion,
  children,
}: {
  orderId: number
  colors: string[]
  saved: string
  inItem: boolean
  suggestion: string | null
  children: React.ReactNode
}) {
  const [picked, setPicked] = useState(saved)
  const [message, setMessage] = useState<Ctx["message"]>(null)
  const [saving, startSave] = useTransition()
  const save = () =>
    startSave(async () => {
      const res = await saveOrderColorAction(orderId, picked)
      if (!res.ok) return setMessage({ ok: false, text: res.error })
      setMessage({
        ok: true,
        text: res.itemRows ? `Đã lưu màu ${picked} cho đơn và cột F của ${res.itemRows} dòng ITEM.` : `Đã lưu màu ${picked} cho đơn. ${res.note ?? ""}`,
      })
    })
  const pick = (c: string) => {
    setPicked(c)
    setMessage(null)
  }
  return (
    <ColorCtx.Provider value={{ colors, saved, inItem, suggestion, picked, setPicked: pick, message, save, saving }}>
      {children}
    </ColorCtx.Provider>
  )
}

/** Header button: enabled once a color is picked that ITEM does not hold yet. */
export function SaveColorButton() {
  const { picked, saved, inItem, save, saving } = useColor()
  const dirty = Boolean(picked) && (!inItem || !same(picked, saved))
  return (
    <Button onClick={save} disabled={!dirty} isLoading={saving} loadingText="Đang lưu..." title={dirty ? `Lưu màu ${picked}` : "Chọn màu áo rồi bấm Lưu"}>
      Lưu
    </Button>
  )
}

export function ColorSaveMessage() {
  const { message } = useColor()
  if (!message) return null
  return (
    <p role="status" className={`mb-4 rounded-md px-3 py-2 text-sm ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
      {message.text}
    </p>
  )
}

/** Shirt color: a button that opens a searchable list of SizeTT colors. */
export function ColorPicker() {
  const { colors, saved, inItem, suggestion, picked, setPicked } = useColor()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState("")
  const [active, setActive] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    const hits = s ? colors.filter((c) => c.toLowerCase().includes(s)) : colors
    // The color guessed from the eBay title goes first.
    const sug = suggestion ? hits.find((c) => same(c, suggestion)) : undefined
    return sug ? [sug, ...hits.filter((c) => c !== sug)] : hits
  }, [colors, q, suggestion])

  useEffect(() => {
    if (!open) return
    search.current?.focus()
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", close)
    return () => document.removeEventListener("mousedown", close)
  }, [open])

  const choose = (c: string) => {
    setPicked(c)
    setOpen(false)
    setQ("")
  }
  const dirty = Boolean(picked) && (!inItem || !same(picked, saved))
  const unknown = Boolean(saved) && !colors.some((c) => same(c, saved))
  const suggested = suggestion ? colors.find((c) => same(c, suggestion)) : undefined

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open)
          setActive(0)
        }}
        className={`flex w-full max-w-64 items-center justify-between gap-2 rounded-md border bg-white px-3 py-1.5 text-left text-sm shadow-xs hover:bg-gray-50 ${
          dirty ? "border-blue-500 ring-2 ring-blue-100" : "border-gray-300"
        }`}
      >
        <span className={picked ? "text-gray-900" : "text-gray-400"}>{picked || "Chọn màu áo"}</span>
        <RiArrowDownSLine className="size-4 shrink-0 text-gray-500" aria-hidden="true" />
      </button>
      {dirty && <p className="mt-1 text-xs text-blue-700">Chưa lưu. Bấm Lưu ở góc trên bên phải.</p>}
      {unknown && !dirty && <p className="mt-1 text-xs text-red-600">Màu này không có trong SizeTT, hãy chọn lại.</p>}
      {!picked && suggested && (
        <button type="button" className="mt-1 text-xs text-blue-600 hover:underline" onClick={() => choose(suggested)}>
          Dùng màu gợi ý: {suggested}
        </button>
      )}
      {open && (
        <div className="absolute left-0 z-40 mt-1 w-72 rounded-lg border border-gray-200 bg-white shadow-lg">
          <div className="flex items-center gap-2 border-b border-gray-100 px-3 py-2">
            <RiSearchLine className="size-4 text-gray-400" aria-hidden="true" />
            <input
              ref={search}
              value={q}
              placeholder={`Tìm trong ${colors.length} màu SizeTT`}
              aria-label="Tìm màu"
              className="w-full text-sm outline-none"
              onChange={(e) => {
                setQ(e.target.value)
                setActive(0)
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault()
                  setActive((a) => Math.min(a + 1, list.length - 1))
                } else if (e.key === "ArrowUp") {
                  e.preventDefault()
                  setActive((a) => Math.max(a - 1, 0))
                } else if (e.key === "Enter" && list[active]) {
                  e.preventDefault()
                  choose(list[active])
                } else if (e.key === "Escape") setOpen(false)
              }}
            />
          </div>
          <ul role="listbox" className="max-h-64 overflow-y-auto py-1">
            {list.length === 0 && <li className="px-3 py-2 text-sm text-gray-500">Không có màu nào khớp.</li>}
            {list.map((c, i) => (
              <li
                key={c}
                role="option"
                aria-selected={same(c, picked)}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault()
                  choose(c)
                }}
                className={`flex cursor-pointer items-center justify-between px-3 py-1.5 text-sm ${i === active ? "bg-blue-50" : ""}`}
              >
                <span>
                  {c}
                  {suggestion && same(c, suggestion) && <span className="ml-2 text-xs text-gray-500">gợi ý từ tên</span>}
                </span>
                {same(c, picked) && <RiCheckLine className="size-4 text-blue-600" aria-hidden="true" />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
