"use server"

import { revalidatePath } from "next/cache"
import { addSource, removeSource, type AddSourceResult } from "@/lib/pull"

export async function addSourceAction(link: string, tab: string): Promise<AddSourceResult> {
  if (typeof link !== "string" || typeof tab !== "string") return { ok: false, error: "Dữ liệu không hợp lệ." }
  const result = await addSource(link, tab)
  if (result.ok) revalidatePath("/settings")
  return result
}

export async function removeSourceAction(id: number) {
  if (!Number.isInteger(id)) return { ok: false as const, error: "Dữ liệu không hợp lệ." }
  const result = removeSource(id)
  if (result.ok) revalidatePath("/settings")
  return result
}
