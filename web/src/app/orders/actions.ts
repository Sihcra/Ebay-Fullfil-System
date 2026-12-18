"use server"

import { revalidatePath } from "next/cache"
import { catalogSheetId, importCatalog } from "@/lib/catalog"
import { clearItemLarge, saveOrderColor, syncOrderLinksToItem, writeItemLarge } from "@/lib/itemColor"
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
export async function pullOrdersAction(sourceId?: number): Promise<PullResult & { catalogNote?: string }> {
  if (sourceId !== undefined && !Number.isInteger(sourceId)) return { ok: false, error: "Dữ liệu không hợp lệ." }
  const catalog = catalogSheetId() ? await importCatalog() : null
  const result = await pullAllSources(sourceId)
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
  // An empty edit is fine: it only pushes design links ITEM is still missing.
  const result = Object.keys(edit).length ? updateOrder(id, edit) : { ok: true as const }
  if (!result.ok) return result
  // Design links typed here also go to ITEM so every order of the item gets them.
  const links = await syncOrderLinksToItem(id)
  if (!links.ok) {
    revalidatePath("/", "layout")
    return { ok: false as const, error: `Đã lưu cho đơn, nhưng ${links.error}` }
  }
  // "Lớn" also goes to ITEM column E so every order of the item prints large.
  // "Thường" takes it back out of column E (other notes there stay).
  const large =
    edit.production_config === "large" ? await writeItemLarge(id)
    : edit.production_config === "normal" ? await clearItemLarge(id)
    : null
  revalidatePath("/", "layout")
  if (large && !large.ok) return { ok: false as const, error: `Đã lưu cho đơn, nhưng ${large.error}` }
  return { ok: true as const, note: [links.note, large?.note].filter(Boolean).join(" ") }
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
