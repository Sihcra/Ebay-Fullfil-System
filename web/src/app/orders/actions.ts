"use server"

import { revalidatePath } from "next/cache"
import { pullAllSources, type PullResult } from "@/lib/pull"
import { createExport, type ExportResult } from "@/lib/repo"

export async function exportOrdersAction(ids: number[]): Promise<ExportResult> {
  if (!Array.isArray(ids) || !ids.every(Number.isInteger)) return { ok: false, error: "Danh sách đơn không hợp lệ." }
  const result = createExport(ids)
  if (result.ok) {
    revalidatePath("/", "layout")
  }
  return result
}

export async function pullOrdersAction(): Promise<PullResult> {
  const result = await pullAllSources()
  if (result.ok) revalidatePath("/", "layout")
  return result
}
