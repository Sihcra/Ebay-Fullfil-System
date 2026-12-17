"use server"

import { revalidatePath } from "next/cache"
import { importCatalog, setCatalogSheet } from "@/lib/catalog"
import { addSource, removeSource, type AddSourceResult } from "@/lib/pull"

export async function addSourceAction(link: string, tab: string, startRow: number | null = null): Promise<AddSourceResult> {
  if (typeof link !== "string" || typeof tab !== "string") return { ok: false, error: "Dữ liệu không hợp lệ." }
  if (startRow !== null && !(Number.isInteger(startRow) && startRow >= 2)) return { ok: false, error: "Dòng bắt đầu phải là số từ 2 trở lên." }
  const result = await addSource(link, tab, startRow)
  if (result.ok) revalidatePath("/settings")
  return result
}

export async function removeSourceAction(id: number) {
  if (!Number.isInteger(id)) return { ok: false as const, error: "Dữ liệu không hợp lệ." }
  const result = removeSource(id)
  if (result.ok) revalidatePath("/settings")
  return result
}

export async function setCatalogSheetAction(link: string) {
  if (typeof link !== "string") return { ok: false as const, error: "Dữ liệu không hợp lệ." }
  const saved = await setCatalogSheet(link)
  if (!saved.ok) return saved
  const imported = await importCatalog()
  revalidatePath("/", "layout")
  return imported.ok ? { ...imported, name: saved.name } : imported
}
