import "server-only"
import { catalogSheetId } from "./catalog.ts"
import { db } from "./db.ts"
import { driveFileLink, driveFolderId, folderImages, isTwoSided, itemRow, parseMunTitle, pickDesignFile } from "./munDesign.ts"
import { munTask, munTasks } from "./mun.ts"
import { appendItemRows, todayVN } from "./itemColor.ts"
import { listDriveFolder } from "./sheets.ts"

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
  | PickByHand

/** Two-sided task (or a folder with several images): staff choose the front and back files by hand. */
export type PickByHand = {
  ok: false
  pick: true
  twoSided: boolean // Mun task over 1 token; otherwise only the front is picked
  error: string
  item_number: string
  print: "S" | "L"
  color: string
  files: { id: string; name: string; size: string }[]
}

/** Work out the ITEM row for one Mun task: title says item, print size and color; the folder holds the files. */
export async function previewMunDesign(title: string, folderLink: string, token?: number | null): Promise<MunPreview> {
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
  const twoSided = isTwoSided(token)
  if (twoSided || "error" in pick) {
    const images = folderImages(files)
    if (images.length === 0) return { ok: false, error: "Thư mục Drive không có ảnh nào." }
    return {
      ok: false,
      pick: true,
      twoSided,
      error: twoSided ? `In 2 mặt (task ${token} token), chọn file mặt trước và mặt sau.` : `${"error" in pick ? pick.error : ""} Chọn file bằng tay.`,
      ...t,
      files: images.map((f) => ({ id: f.id, name: f.name, size: f.width && f.height ? `${f.width}x${f.height}` : "" })),
    }
  }
  const fileUrl = driveFileLink(pick.file.id)
  const inItem = Boolean(db().prepare("SELECT 1 FROM designs WHERE item_number = ?").get(t.item_number))
  return { ok: true, ...t, fileName: pick.file.name, fileUrl, row: itemRow(t, fileUrl), inItem }
}

export type WriteResult = { ok: true; range?: string; written: number } | { ok: false; error: string }

type Ready = Extract<MunPreview, { ok: true }>

/** Append rows to ITEM in the catalog sheet, then to the local catalog so orders match at once. */
async function writeRows(items: Ready[]): Promise<WriteResult> {
  const fresh = items.filter((p) => !p.inItem)
  if (fresh.length === 0) return { ok: false, error: "Không có dòng mới nào để ghi, các item đã có trong ITEM." }
  const id = catalogSheetId()
  if (!id) return { ok: false, error: "Chưa có sheet ITEM. Thêm ở trang Cài đặt." }
  let range
  try {
    range = (await appendItemRows(id, fresh.map((p) => p.row))).updatedRange
  } catch (e) {
    return { ok: false, error: `Ghi vào ITEM lỗi: ${(e as Error).message}` }
  }
  const add = db().prepare(
    `INSERT INTO designs (item_number, front_url, back_url, mockup_front_url, mockup_back_url, color, note, design_date)
     VALUES (?, ?, NULL, NULL, NULL, ?, ?, ?) ON CONFLICT (item_number) DO NOTHING`,
  )
  for (const p of fresh) add.run(p.item_number, p.fileUrl, p.color, p.print === "L" ? "large" : null, todayVN())
  return { ok: true, range, written: fresh.length }
}

/** One task typed by hand: title plus Drive folder link. */
export async function writeMunDesign(title: string, folderLink: string): Promise<WriteResult> {
  // Recompute on the server instead of trusting a row sent from the browser.
  const p = await previewMunDesign(title, folderLink)
  if (!p.ok) return p
  return writeRows([p])
}

export type MunCandidate = { taskId: string; taskStatus: string; title: string; created: string; orders: number } & (
  | Ready
  | PickByHand
  | { ok: false; error: string; item_number: string }
)

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))
const SCAN_DAYS = 60

/**
 * Finished Mun tasks (in review or done) whose title names an item ITEM does not have yet.
 * Newest task wins when an item was designed twice.
 */
export async function findMunDesigns(): Promise<{ ok: true; scanned: number; candidates: MunCandidate[] } | { ok: false; error: string }> {
  const since = new Date(Date.now() - SCAN_DAYS * 864e5).toISOString().slice(0, 10)
  let tasks
  try {
    tasks = [...(await munTasks("review", since)), ...(await munTasks("done", since))]
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
  tasks.sort((a, b) => b.created_at.localeCompare(a.created_at))
  const conn = db()
  const inItem = conn.prepare("SELECT 1 FROM designs WHERE item_number = ?")
  const orderCount = conn.prepare("SELECT COUNT(*) AS n FROM orders WHERE item_number = ?")
  const seen = new Set<string>()
  const candidates: MunCandidate[] = []
  for (const t of tasks) {
    const parsed = parseMunTitle(t.title)
    if (!parsed || seen.has(parsed.item_number) || inItem.get(parsed.item_number)) continue
    seen.add(parsed.item_number)
    const base = {
      taskId: t.id,
      taskStatus: t.status,
      title: t.title,
      created: t.created_at.slice(0, 10),
      orders: (orderCount.get(parsed.item_number) as { n: number }).n,
    }
    try {
      const detail = await munTask(t.id)
      const folder = (detail.design_urls ?? []).find((u) => driveFolderId(u))
      if (!folder) {
        candidates.push({ ...base, ok: false, item_number: parsed.item_number, error: "Task chưa có link thư mục Drive." })
      } else {
        const p = await previewMunDesign(t.title, folder, detail.token)
        candidates.push(p.ok || "pick" in p ? { ...base, ...p } : { ...base, ...p, item_number: parsed.item_number })
      }
    } catch (e) {
      candidates.push({ ...base, ok: false, item_number: parsed.item_number, error: (e as Error).message })
    }
    await pause(700)
  }
  return { ok: true, scanned: tasks.length, candidates }
}

/** Write the chosen tasks to ITEM, recomputing each one from Mun and Drive. */
export async function writeMunTasks(taskIds: string[]): Promise<WriteResult> {
  const ready: Ready[] = []
  for (const id of taskIds) {
    try {
      const d = await munTask(id)
      const folder = (d.design_urls ?? []).find((u) => driveFolderId(u))
      if (!folder) continue
      const p = await previewMunDesign(d.title, folder, d.token)
      if (p.ok && !ready.some((r) => r.item_number === p.item_number)) ready.push(p)
    } catch {
      // Skip a task Mun or Drive can't give us now; the rest still go in.
    }
  }
  return writeRows(ready)
}

/** Save a task whose files staff picked by hand (two-sided prints): front in B, back in C. */
export async function writeMunPicked(taskId: string, frontId: string, backId: string): Promise<WriteResult> {
  let d
  try {
    d = await munTask(taskId)
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
  const t = parseMunTitle(d.title)
  const folder = (d.design_urls ?? []).map(driveFolderId).find(Boolean)
  if (!t || !folder) return { ok: false, error: "Task không có item number trong title hoặc không có thư mục Drive." }
  const files = folderImages(await listDriveFolder(folder))
  // Only files from this task's own folder can be saved.
  const has = (id: string) => files.some((f) => f.id === id)
  if (!has(frontId) || (backId && !has(backId))) return { ok: false, error: "File đã chọn không nằm trong thư mục của task." }
  if (frontId === backId) return { ok: false, error: "Mặt trước và mặt sau đang là cùng một file." }
  const fileUrl = driveFileLink(frontId)
  const inItem = Boolean(db().prepare("SELECT 1 FROM designs WHERE item_number = ?").get(t.item_number))
  const back = backId ? driveFileLink(backId) : ""
  const res = await writeRows([
    { ok: true, ...t, fileName: "", fileUrl, row: itemRow(t, fileUrl, back), inItem },
  ])
  if (res.ok && back) db().prepare("UPDATE designs SET back_url = ? WHERE item_number = ?").run(back, t.item_number)
  return res
}
