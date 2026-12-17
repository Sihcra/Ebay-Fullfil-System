import Link from "next/link"
import { RiCheckboxCircleLine, RiErrorWarningLine, RiInboxLine, RiTruckLine } from "@remixicon/react"
import { PageHeader } from "@/components/Sidebar"
import { BarChart } from "@/components/tremor/BarChart"
import { Card } from "@/components/tremor/Card"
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

export default function Dashboard() {
  const orders = listOrders()
  const days = [...new Set(orders.map((o) => o.date))].sort().slice(-7)
  const ordersByDay = days.map((d) => ({
    date: d.slice(5),
    "Đơn": orders.filter((o) => o.date === d).length,
  }))
  return (
    <>
      <PageHeader title="Tổng quan" description="Tình trạng đơn hiện tại" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
        <Card className="xl:col-span-2">
          <h2 className="text-base font-semibold text-gray-900">Đơn theo ngày</h2>
          <BarChart
            className="mt-4 h-64"
            data={ordersByDay}
            index="date"
            categories={["Đơn"]}
            colors={["blue"]}
            allowDecimals={false}
          />
        </Card>
        <Card>
          <h2 className="text-base font-semibold text-gray-900">Theo trạng thái</h2>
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
