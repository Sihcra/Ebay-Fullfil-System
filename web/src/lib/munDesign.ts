// Pure rules for turning a finished Mun Design task into an ITEM row.
// No imports so `node --test` can run it directly.

/** "San Diego Chargers ... T shirt 840196127551-S-ASH" -> item, print size, shirt color. */
export type MunTitle = { item_number: string; print: "S" | "L"; color: string }

/**
 * Current titles end with "<item number>-<S|L>-<color>": S normal print, L large print.
 * Older tasks wrote "<item number>-<color>" (normal) or "<item number>L-<color>" (large).
 * A color like "s ash" is a sweatshirt color, the same way ITEM writes "S ASH".
 */
export function parseMunTitle(title: string): MunTitle | null {
  const t = title.trim()
  const current = t.match(/(\d{9,15})\s*-\s*([SL])\s*-\s*(\S.*)$/i)
  if (current) return { item_number: current[1], print: current[2].toUpperCase() as "S" | "L", color: current[3].trim() }
  const older = t.match(/(\d{9,15})(L?)\s*-\s*([A-Za-z].*)$/i)
  if (older) return { item_number: older[1], print: older[2] ? "L" : "S", color: older[3].trim() }
  return null
}

export type DriveFile = { id: string; name: string; mimeType: string; width?: number; height?: number }

const isLarge = (f: DriveFile) => (f.width === 4800 && f.height === 5400) || /\b48\s*x\s*54\b/i.test(f.name)

/**
 * The folder holds a 4800x5400 image for a large print, the normal image, and a PSD.
 * Pick the image that matches the print size; the PSD is never used.
 */
export function pickDesignFile(files: DriveFile[], print: "S" | "L"): { file: DriveFile } | { error: string } {
  const pool = folderImages(files).filter((f) => isLarge(f) === (print === "L"))
  if (pool.length === 1) return { file: pool[0] }
  const kind = print === "L" ? "khổ lớn 4800x5400" : "khổ thường"
  if (pool.length === 0) return { error: `Thư mục không có ảnh ${kind}.` }
  return { error: `Thư mục có ${pool.length} ảnh ${kind}, không biết chọn file nào.` }
}

export const driveFileLink = (id: string) => `https://drive.google.com/file/d/${id}/view?usp=drive_link`

/** Drive folder id from a folder link, or null. */
export function driveFolderId(url: string): string | null {
  return url.match(/\/folders\/([\w-]{10,})/)?.[1] ?? null
}

/**
 * ITEM columns as the sheet uses them today: A item, B front, C back, D mockup front, E "large" or empty, F color,
 * G where the design came from ("Mun" or "Pink").
 */
export function itemRow(t: MunTitle, frontUrl: string, backUrl = "", source = "Mun"): string[] {
  // Rows are entered as if typed, so a color must never start like a formula.
  const color = t.color.replace(/^[=+@-]+/, "").trim()
  return [t.item_number, frontUrl, backUrl, "", t.print === "L" ? "large" : "", color, source]
}

/** A Mun task costing more than 1 token is a two-sided print: a person picks the front and back files. */
export const isTwoSided = (token: number | null | undefined) => (token ?? 0) > 1

/** Images in a design folder a person can choose from (the PSD is left out). */
export const folderImages = (files: DriveFile[]) =>
  files.filter((f) => f.mimeType.startsWith("image/") && !/photoshop/i.test(f.mimeType) && !/\.psd$/i.test(f.name))
