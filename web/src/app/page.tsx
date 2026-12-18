import Link from "next/link"
import { connection } from "next/server"
import { RiCheckboxCircleLine, RiErrorWarningLine, RiInboxLine, RiTruckLine } from "@remixicon/react"
import { PageHeader } from "@/components/Sidebar"
import { BarChart } from "@/components/tremor/BarChart"
import { Card } from "@/components/tremor/Card"
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRoot, TableRow } from "@/components/tremor/Table"
import { listOrders } from "@/lib/repo"
import { statusLabel, type OrderStatus } from "@/lib/status"

const kpis: { status: OrderStatus[]; label: string; hint: string; icon: typeof RiInboxLine; tone: string }[] = [
  { status: ["new"], label: "Đơn mới", hint: "Vừa kéo từ sheet", icon: RiInboxLine, tone: "bg-blue-50 text-blue-600" },
  {
    status: ["missing_design", "missing_sku"],
    label: "Cần xử lý",
    hint: "Thiếu design hoặc SKU",
    icon: RiErrorWarningLine,
    tone: "bg-amber-50 text-amber-600",
  },
  { status: ["ready"], label: "Sẵn sàng xuất", hint: "Đủ design và SKU", icon: RiCheckboxCircleLine, tone: "bg-emerald-50 text-emerald-600" },
  { status: ["exported"], label: "Chờ tracking", hint: "Đã xuất CSV cho Mango", icon: RiTruckLine, tone: "bg-violet-50 text-violet-600" },
]

// Columns of the per-person table; no status = every order.
const byPersonCols: { label: string; status?: OrderStatus[] }[] = [
  { label: "Tổng đơn" },
  { label: "Sẵn sàng xuất", status: ["ready"] },
  { label: "Thiếu design", status: ["missing_design"] },
  { label: "Thiếu SKU / cần xem", status: ["missing_sku", "review", "new"] },
  { label: "Đã xuất CSV", status: ["exported"] },
  { label: "Xong (có tracking)", status: ["tracking", "synced"] },
]

// Dates are the order date as yyyy-mm-dd, in Vietnam time.
const ymd = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" })
const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s)
const dmy = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}/${day.slice(0, 4)}`

// The page depends on the URL and today's date: render it per request, no instant shell.
export const instant = false

export default async function Dashboard({ searchParams }: PageProps<"/">) {
  const sp = await searchParams
  await connection()
  const today = ymd(new Date())
  // Default: today only. "all" = every order.
  const showAll = sp.range === "all"
  let from = isDay(sp.from) ? sp.from : today
  let to = isDay(sp.to) ? sp.to : isDay(sp.from) ? sp.from : today
  if (from > to) [from, to] = [to, from]
  const presets = [
    { label: "Hôm nay", from: today, to: today },
    { label: "Hôm qua", from: addDays(today, -1), to: addDays(today, -1) },
    { label: "7 ngày", from: addDays(today, -6), to: today },
    { label: "30 ngày", from: addDays(today, -29), to: today },
  ]

  const all = listOrders()
  const orders = showAll ? all : all.filter((o) => o.date >= from && o.date <= to)
  const people = [...new Set(all.map((o) => o.source))].sort((a, b) => a.localeCompare(b))
  // Chart: each day of the range, at least the 7 days up to its end, split by person.
  const chartEnd = showAll ? today : to
  const chartStart = showAll ? addDays(today, -29) : from < addDays(to, -6) ? from : addDays(to, -6)
  const days: string[] = []
  for (let d = chartStart; d <= chartEnd && days.length < 92; d = addDays(d, 1)) days.push(d)
  const ordersByDay = days.map((d) => ({
    date: `${d.slice(8)}/${d.slice(5, 7)}`,
    ...Object.fromEntries(people.map((p) => [p, all.filter((o) => o.date === d && o.source === p).length])),
  }))
  const rangeLabel = showAll ? "Tất cả đơn" : from === to ? `Ngày ${dmy(from)}` : `Từ ${dmy(from)} đến ${dmy(to)}`
  const chip = (active: boolean) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
      active ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
    }`
  return (
    <>
      <PageHeader title="Tổng quan" description={`${rangeLabel}: ${orders.length} đơn`} />
      <form className="mb-4 flex flex-wrap items-center gap-2" action="/">
        {presets.map((p) => (
          <Link key={p.label} href={`/?from=${p.from}&to=${p.to}`} className={chip(!showAll && from === p.from && to === p.to)}>
            {p.label}
          </Link>
        ))}
        <Link href="/?range=all" className={chip(showAll)}>
          Tất cả
        </Link>
        <span className="ml-2 text-sm text-gray-500">Từ</span>
        <input type="date" name="from" defaultValue={from} aria-label="Từ ngày" className="rounded-lg border border-gray-300 bg-white px-2 py-1 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-50" />
        <span className="text-sm text-gray-500">đến</span>
        <input type="date" name="to" defaultValue={to} aria-label="Đến ngày" className="rounded-lg border border-gray-300 bg-white px-2 py-1 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-50" />
        <button type="submit" className={chip(false)}>
          Xem
        </button>
      </form>
        <Card className="mb-6">
          <h2 className="text-base font-semibold text-gray-900">Đơn theo ngày, theo từng người</h2>
          <BarChart
            className="mt-4 h-64"
            data={ordersByDay}
            index="date"
            categories={people}
            colors={["blue", "emerald", "violet", "amber", "cyan", "pink", "lime", "fuchsia", "gray"]}
            type="stacked"
            allowDecimals={false}
          />
        </Card>
      <Card className="p-0">
        <h2 className="px-5 pt-5 text-base font-semibold text-gray-900">Theo từng người</h2>
        <p className="px-5 text-xs text-gray-500">{rangeLabel}</p>
        <TableRoot className="mt-3">
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Người / sheet</TableHeaderCell>
                {byPersonCols.map((c) => (
                  <TableHeaderCell key={c.label} className="text-right">{c.label}</TableHeaderCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {[...people, null].map((p) => {
                const mine = p === null ? orders : orders.filter((o) => o.source === p)
                return (
                  <TableRow key={p ?? "__total"} className={p === null ? "bg-gray-50 font-semibold" : undefined}>
                    <TableCell className="text-gray-900">{p ?? "Tổng"}</TableCell>
                    {byPersonCols.map((c) => (
                      <TableCell key={c.label} className="text-right tabular-nums text-gray-900">
                        {c.status ? mine.filter((o) => c.status!.includes(o.status)).length : mine.length}
                      </TableCell>
                    ))}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </TableRoot>
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => {
          const n = orders.filter((o) => k.status.includes(o.status)).length
          return (
            <Card key={k.label} className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-600">{k.label}</p>
                <span className={`flex size-9 items-center justify-center rounded-lg ${k.tone}`}>
                  <k.icon className="size-5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-semibold tracking-tight text-gray-900 tabular-nums">{n}</p>
              <p className="mt-1 text-xs text-gray-500">{k.hint}</p>
            </Card>
          )
        })}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card>
          <h2 className="text-base font-semibold text-gray-900">Theo trạng thái</h2>
          <p className="text-xs text-gray-500">{rangeLabel}</p>
          <ul className="mt-3 -mx-2 text-sm">
            {(Object.keys(statusLabel) as OrderStatus[]).map((s) => (
              <li key={s}>
                <Link
                  href={`/orders?status=${s}`}
                  className="flex justify-between rounded-lg px-2 py-2 text-gray-700 transition-colors hover:bg-gray-50 hover:text-blue-600"
                >
                  {statusLabel[s]}
                  <span className="font-medium tabular-nums text-gray-900">
                    {orders.filter((o) => o.status === s).length}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  )
}
