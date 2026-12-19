// One-off: fill empty ITEM DATE cells from a JSON map { item_number: "yyyy-mm-dd" }.
// Usage: node scripts/backfill-item-dates.mts <dates.json> [--write]   (without --write it only prints what it would do)
import { readFileSync } from "node:fs"
import { DatabaseSync } from "node:sqlite"
import { itemOffset } from "../src/lib/catalogSheet.ts"
import { readTab, writeCells } from "../src/lib/sheets.ts"

const [file, flag] = process.argv.slice(2)
const dates: Record<string, string> = JSON.parse(readFileSync(file, "utf8"))
const db = new DatabaseSync("data/app.db")
const sheet = (db.prepare("SELECT value FROM app_settings WHERE key = 'catalog_sheet'").get() as { value: string }).value
const rows = await readTab(sheet, "ITEM", "A:B")
if (itemOffset(rows[0]) !== 1) throw new Error("ITEM has no DATE column in A")
const cells = rows.flatMap((r, i) => {
  const item = (r[1] ?? "").trim()
  return i > 0 && !(r[0] ?? "").trim() && dates[item] ? [{ cell: `A${i + 1}`, value: dates[item], item }] : []
})
console.log(`${cells.length} empty DATE cells to fill for ${new Set(cells.map((c) => c.item)).size} items`, cells.slice(0, 3))
if (flag === "--write") {
  await writeCells(sheet, "ITEM", cells)
  const set = db.prepare("UPDATE designs SET design_date = ? WHERE item_number = ? AND design_date IS NULL")
  for (const c of cells) set.run(c.value, c.item)
  console.log("written")
}
