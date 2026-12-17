import "server-only"

// Mango public API. Key from MANGO_API_KEY in web/.env.local. Limit: 10 requests/second.
const BASE = "https://v3.mangoteeprints.com/api/public/v1"
const PAGE_SIZE = 100 // largest page the API accepts

export type MangoOrder = {
  id: string
  order_id: string
  source_order_code: string | null // the eBay order number
  status: string // e.g. processing, in_production, shipped, rejected
  tracking_number: string | null
  rejected_status: string | null // e.g. ip_violation
  error: { reason_code?: string; msg?: string } | null
  created_at: string
}

type Envelope<T> = { status: boolean; code: string; message: string; data: T }

function apiKey(): string {
  const key = process.env.MANGO_API_KEY?.trim()
  if (!key) throw new Error("Chưa có MANGO_API_KEY trong file web/.env.local (khởi động lại app sau khi thêm).")
  return key
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { headers: { "X-API-Key": apiKey() }, cache: "no-store" })
  const body = (await res.json().catch(() => null)) as Envelope<T> | null
  // Mango can answer HTTP 200 with status: false for business errors.
  if (!res.ok || !body?.status) throw new Error(`Mango lỗi ${res.status}: ${body?.message ?? res.statusText}`)
  return body.data
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Every Mango order created on or after `fromDate` (yyyy-mm-dd), all pages. */
export async function mangoOrdersSince(fromDate: string): Promise<MangoOrder[]> {
  const out: MangoOrder[] = []
  for (let page = 1; ; page++) {
    const data = await get<{ items: MangoOrder[]; pagination: { pages: number } }>(
      `/orders?from_date=${encodeURIComponent(fromDate)}&limit=${PAGE_SIZE}&page=${page}`,
    )
    out.push(...data.items)
    if (page >= data.pagination.pages || data.items.length === 0) return out
    await pause(120) // stay under 10 requests/second
  }
}

/** eBay order number of a Mango order; replacements carry it inside order_id ("RP_<number>_..."). */
export function ebayNumberOf(m: Pick<MangoOrder, "source_order_code" | "order_id">): string {
  if (m.source_order_code) return m.source_order_code.trim()
  return m.order_id.match(/\d{2}-\d{5}-\d{5}/)?.[0] ?? m.order_id.trim()
}
