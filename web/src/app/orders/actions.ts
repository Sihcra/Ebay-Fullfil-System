"use server"

import { revalidatePath } from "next/cache"
import { catalogSheetId, importCatalog } from "@/lib/catalog"
import { saveOrderColor } from "@/lib/itemColor"
import { checkMango, type MangoCheckResult } from "@/lib/mangoCheck"
import { pullAllSources, type PullResult } from "@/lib/pull"
import { createExport, updateOrder, type ExportResult, type OrderEdit } from "@/lib/repo"

export async function exportOrdersAction(ids: number[]): Promise<ExportResult> {
  if (!Array.isArray(ids) || !ids.every(Number.isInteger)) return { ok: false, error: "Danh sách đơn không hợp lệ." }
  const result = createExport(ids)
  if (result.ok) {
    revalidatePath("/", "layout")
  }
  return result
}

/** Refresh ITEM/SizeTT (when set up) and pull new orders. */
export async function pullOrdersAction(): Promise<PullResult & { catalogNote?: string }> {
  const catalog = catalogSheetId() ? await importCatalog() : null
  const result = await pullAllSources()
  if (result.ok || catalog?.ok) revalidatePath("/", "layout")
  if (!result.ok || !catalog) return result
  return {
    ...result,
    catalogNote: catalog.ok ? `ITEM ${catalog.designs} item, SizeTT ${catalog.skus} mã` : `ITEM/SizeTT lỗi: ${catalog.error}`,
  }
}

export async function checkMangoAction(): Promise<MangoCheckResult> {
  const result = await checkMango()
  if (result.ok) revalidatePath("/", "layout")
  return result
}

export async function updateOrderAction(id: number, edit: OrderEdit) {
  if (!Number.isInteger(id) || typeof edit !== "object" || edit === null) {
    return { ok: false as const, error: "Dữ liệu không hợp lệ." }
  }
  const result = updateOrder(id, edit)
  if (result.ok) revalidatePath("/", "layout")
  return result
}

/** Color picked on the order page: saved on the order and in ITEM column F. */
export async function saveOrderColorAction(id: number, color: string) {
  if (!Number.isInteger(id) || typeof color !== "string" || !color.trim() || color.length > 60) {
    return { ok: false as const, error: "Dữ liệu không hợp lệ." }
  }
  const result = await saveOrderColor(id, color)
  revalidatePath("/", "layout")
  return result
}
