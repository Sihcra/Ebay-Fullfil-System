import "server-only"

// Mun Design public API. Key in web/.env.local as MUN_API_KEY; base can be changed with MUN_API_BASE.
const BASE = process.env.MUN_API_BASE ?? "https://api-dev.munpod.design"

export type MunTask = { id: string; order_id: string; title: string; status: string; created_at: string; token?: number | null }
export type MunTaskDetail = MunTask & { design_urls?: string[] | null; product_type?: string | null }

async function call<T>(path: string): Promise<T> {
  const key = process.env.MUN_API_KEY
  if (!key) throw new Error("Chưa có MUN_API_KEY trong web/.env.local.")
  const res = await fetch(`${BASE}${path}`, { headers: { "X-API-Key": key } })
  if (!res.ok) throw new Error(`Mun API lỗi ${res.status} ở ${path.split("?")[0]}`)
  return (await res.json()) as T
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Tasks in one status, newest first, stopping at tasks created before `since` (yyyy-mm-dd). */
export async function munTasks(status: string, since: string): Promise<MunTask[]> {
  const out: MunTask[] = []
  for (let page = 1; page <= 100; page++) {
    const body = await call<{ data: MunTask[]; pagination: { total_pages: number } }>(
      `/orders?status=${encodeURIComponent(status)}&per_page=100&page=${page}`,
    )
    out.push(...body.data)
    const oldest = body.data.at(-1)?.created_at ?? ""
    if (page >= body.pagination.total_pages || oldest.slice(0, 10) < since) break
    await pause(700) // Mun allows 100 requests a minute
  }
  return out.filter((t) => t.created_at.slice(0, 10) >= since)
}

export async function munTask(id: string): Promise<MunTaskDetail> {
  return (await call<{ data: MunTaskDetail }>(`/orders/${encodeURIComponent(id)}`)).data
}
