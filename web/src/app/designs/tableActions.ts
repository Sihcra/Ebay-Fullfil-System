"use server"

import { revalidatePath } from "next/cache"
import { writeItemLinks } from "@/lib/itemColor"
import { searchDesigns, type DesignFilter } from "@/lib/repo"

const isDay = (s: unknown) => s === undefined || s === "" || (typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s))
const SORTS = ["date_desc", "date_asc", "item"]

export async function searchDesignsAction(q: string, page: number, f: DesignFilter = {}) {
  if (typeof q !== "string" || q.length > 200 || !Number.isInteger(page) || page < 1) return { rows: [], total: 0 }
  if (!isDay(f?.from) || !isDay(f?.to) || (f?.sort !== undefined && !SORTS.includes(f.sort))) return { rows: [], total: 0 }
  return searchDesigns(q, page, { from: f.from || undefined, to: f.to || undefined, sort: f.sort })
}

/** Fix the design links of one item (e.g. front and back picked the wrong way round); writes ITEM B, C, D. */
export async function updateDesignLinksAction(item: string, links: { front_url: string; back_url: string; mockup_front_url: string }) {
  if (typeof item !== "string" || !/^\d{6,}$/.test(item.trim())) return { ok: false as const, error: "Item number không hợp lệ." }
  const vals = [links?.front_url, links?.back_url, links?.mockup_front_url]
  if (!vals.every((v) => typeof v === "string" && v.length < 2000)) return { ok: false as const, error: "Dữ liệu không hợp lệ." }
  if (!links.front_url.trim() && !links.back_url.trim()) return { ok: false as const, error: "Cần ít nhất link mặt trước hoặc mặt sau." }
  const res = await writeItemLinks(item.trim(), links)
  if (res.ok) revalidatePath("/", "layout")
  return res
}
