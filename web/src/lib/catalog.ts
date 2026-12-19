import "server-only"
import { parseItemTab, parseSizeTab } from "./catalogSheet.ts"
import { db } from "./db.ts"
import { readTab, spreadsheetIdFrom, spreadsheetInfo } from "./sheets.ts"

// The original fulfill sheet holds the design catalog (ITEM) and the Mango SKU table (SizeTT).
const KEY = "catalog_sheet"
const ITEM_TAB = "ITEM"
const SIZE_TAB = "SizeTT"

export function catalogSheetId(): string | null {
  const row = db().prepare("SELECT value FROM app_settings WHERE key = ?").get(KEY) as { value: string } | undefined
  return row?.value ?? null
}

export type CatalogResult = { ok: true; designs: number; skus: number } | { ok: false; error: string }

/** Remember the catalog sheet after checking both tabs are there. */
export async function setCatalogSheet(link: string): Promise<{ ok: true; name: string } | { ok: false; error: string }> {
  const id = spreadsheetIdFrom(link)
  if (!id) return { ok: false, error: "Link không phải link Google Sheet." }
  try {
    const info = await spreadsheetInfo(id)
    const missing = [ITEM_TAB, SIZE_TAB].filter((t) => !info.tabs.some((x) => x.title === t))
    if (missing.length) return { ok: false, error: `Sheet "${info.title}" không có tab ${missing.join(", ")}.` }
    db()
      .prepare("INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value")
      .run(KEY, id)
    return { ok: true, name: info.title }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

/** Replace the local copy of ITEM and SizeTT with what the sheet has now. */
export async function importCatalog(): Promise<CatalogResult> {
  const id = catalogSheetId()
  if (!id) return { ok: false, error: "Chưa có link sheet ITEM/SizeTT. Thêm ở trang Cài đặt." }
  let designs, skus
  try {
    designs = parseItemTab(await readTab(id, ITEM_TAB))
    skus = parseSizeTab(await readTab(id, SIZE_TAB))
  } catch (e) {
    return { ok: false, error: `Đọc ITEM/SizeTT lỗi: ${(e as Error).message}` }
  }
  if (designs.length === 0 || skus.length === 0) {
    return { ok: false, error: `ITEM có ${designs.length} dòng, SizeTT có ${skus.length} dòng. Không thay dữ liệu cũ.` }
  }
  const conn = db()
  conn.exec("BEGIN")
  try {
    conn.exec("DELETE FROM designs; DELETE FROM sku_map;")
    const addDesign = conn.prepare(
      `INSERT INTO designs (item_number, front_url, back_url, mockup_front_url, mockup_back_url, color, note, design_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    for (const d of designs) {
      addDesign.run(d.item_number, d.front_url, d.back_url, d.mockup_front_url, d.mockup_back_url, d.color, d.note, d.design_date)
    }
    const addSku = conn.prepare("INSERT INTO sku_map (key, label, sku) VALUES (?, ?, ?)")
    for (const s of skus) addSku.run(s.key, s.label, s.sku)
    conn.exec("COMMIT")
  } catch (e) {
    conn.exec("ROLLBACK")
    return { ok: false, error: `Không lưu được ITEM/SizeTT: ${(e as Error).message}` }
  }
  return { ok: true, designs: designs.length, skus: skus.length }
}
