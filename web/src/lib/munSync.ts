import "server-only"
import { catalogSheetId } from "./catalog.ts"
import { db } from "./db.ts"
import { driveFileLink, driveFolderId, itemRow, parseMunTitle, pickDesignFile } from "./munDesign.ts"
import { appendRows, listDriveFolder } from "./sheets.ts"

export type MunPreview =
  | {
      ok: true
      item_number: string
      print: "S" | "L"
      color: string
      fileName: string
      fileUrl: string
      row: string[]
      inItem: boolean // ITEM already has this item: nothing to write
    }
  | { ok: false; error: string }

/** Work out the ITEM row for one Mun task: title says item, print size and color; the folder holds the files. */
export async function previewMunDesign(title: string, folderLink: string): Promise<MunPreview> {
  const t = parseMunTitle(title)
  if (!t) return { ok: false, error: 'Title không có dạng "...<item number>-<S hoặc L>-<màu>", ví dụ "... 840196127551-S-ASH".' }
  const folder = driveFolderId(folderLink)
  if (!folder) return { ok: false, error: "Link không phải link thư mục Google Drive." }
  let files
  try {
    files = await listDriveFolder(folder)
  } catch (e) {
    return { ok: false, error: `Không mở được thư mục Drive: ${(e as Error).message}` }
  }
  const pick = pickDesignFile(files, t.print)
  if ("error" in pick) return { ok: false, error: pick.error }
  const fileUrl = driveFileLink(pick.file.id)
  const inItem = Boolean(db().prepare("SELECT 1 FROM designs WHERE item_number = ?").get(t.item_number))
  return { ok: true, ...t, fileName: pick.file.name, fileUrl, row: itemRow(t, fileUrl), inItem }
}

export type WriteResult = { ok: true; range?: string } | { ok: false; error: string }

/** Append the row to ITEM in the catalog sheet, then add it to the local catalog so orders match at once. */
export async function writeMunDesign(title: string, folderLink: string): Promise<WriteResult> {
  // Recompute on the server instead of trusting a row sent from the browser.
  const p = await previewMunDesign(title, folderLink)
  if (!p.ok) return p
  if (p.inItem) return { ok: false, error: `Item ${p.item_number} đã có trong ITEM, không ghi thêm.` }
  const id = catalogSheetId()
  if (!id) return { ok: false, error: "Chưa có sheet ITEM. Thêm ở trang Cài đặt." }
  let range
  try {
    range = (await appendRows(id, "ITEM", [p.row])).updatedRange
  } catch (e) {
    return { ok: false, error: `Ghi vào ITEM lỗi: ${(e as Error).message}` }
  }
  db()
    .prepare(
      `INSERT INTO designs (item_number, front_url, back_url, mockup_front_url, mockup_back_url, color, note)
       VALUES (?, ?, NULL, NULL, NULL, ?, ?) ON CONFLICT (item_number) DO NOTHING`,
    )
    .run(p.item_number, p.fileUrl, p.color, p.print === "L" ? "large" : null)
  return { ok: true, range }
}
