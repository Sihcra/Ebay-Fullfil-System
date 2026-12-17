import "server-only"
import { db } from "./db.ts"
import { ebayNumberOf, mangoOrdersSince, type MangoOrder } from "./mango.ts"

export type MangoCheckResult =
  | { ok: true; checked: number; onMango: number; missing: string[]; rejected: string[]; tracking: number; elsewhere: number }
  | { ok: false; error: string }

type Row = { id: number; order_id: string; order_date: string | null; status: string; tracking: string | null; exported_by_app: number }

const isoDaysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)

// Several Mango orders can share an eBay number (replacements). A live one beats a rejected one, newer beats older.
function better(a: MangoOrder, b: MangoOrder) {
  const live = (m: MangoOrder) => (m.status === "rejected" ? 0 : 1)
  if (live(a) !== live(b)) return live(a) > live(b) ? a : b
  return a.created_at >= b.created_at ? a : b
}

/**
 * Look up recent orders (sale date within `days`) on Mango by eBay order number.
 * On Mango -> "exported" (or "tracking" when Mango has a tracking number).
 * Not on Mango, or only rejected there -> back to the to-do flow, unless this app exported it or it has tracking.
 */
export async function checkMango(days = 7): Promise<MangoCheckResult> {
  const since = isoDaysAgo(days)
  const rows = db()
    .prepare(
      `SELECT o.id, o.order_id, o.order_date, o.status, o.tracking,
         EXISTS (SELECT 1 FROM export_items i WHERE i.order_row_id = o.id) AS exported_by_app
       FROM orders o WHERE o.order_date >= ?`,
    )
    .all(since) as unknown as Row[]
  if (rows.length === 0) return { ok: false, error: `Không có đơn nào bán từ ${since}. Hãy kéo đơn từ sheet trước.` }

  let mango: MangoOrder[]
  try {
    mango = await mangoOrdersSince(isoDaysAgo(days + 1)) // Mango order is created after the sale
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
  const byNumber = new Map<string, MangoOrder>()
  for (const m of mango) {
    const k = ebayNumberOf(m)
    const prev = byNumber.get(k)
    byNumber.set(k, prev ? better(prev, m) : m)
  }

  const conn = db()
  const save = conn.prepare(
    "UPDATE orders SET mango_status = ?, mango_note = ?, mango_checked_at = datetime('now', 'localtime'), status = ?, tracking = ? WHERE id = ?",
  )
  const SETTLED = new Set(["tracking", "synced"])
  const result = { checked: rows.length, onMango: 0, missing: [] as string[], rejected: [] as string[], tracking: 0, elsewhere: 0 }
  conn.exec("BEGIN")
  try {
    for (const r of rows) {
      const m = byNumber.get(r.order_id)
      let status = r.status
      let tracking = r.tracking
      if (m && m.status !== "rejected") {
        result.onMango++
        if (!tracking && m.tracking_number) {
          tracking = m.tracking_number
          result.tracking++
        }
        if (!SETTLED.has(status)) status = tracking ? "tracking" : "exported"
      } else {
        // Not on Mango but already has tracking: shipped some other way, nothing to do.
        if (!m && tracking) result.elsewhere++
        else (m ? result.rejected : result.missing).push(r.order_id)
        // "new" lets match.ts work out design / SKU / ready again.
        if (!tracking && !r.exported_by_app && !SETTLED.has(status)) status = "new"
      }
      const note = m?.status === "rejected" ? [m.rejected_status, m.error?.msg].filter(Boolean).join(": ") || null : null
      save.run(m?.status ?? "missing", note, status, tracking, r.id)
    }
    conn.exec("COMMIT")
  } catch (e) {
    conn.exec("ROLLBACK")
    return { ok: false, error: `Không lưu được kết quả: ${(e as Error).message}` }
  }
  const unique = (xs: string[]) => [...new Set(xs)]
  return { ok: true, ...result, missing: unique(result.missing), rejected: unique(result.rejected) }
}
