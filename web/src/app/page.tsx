import Link from "next/link"
import { PageHeader } from "@/components/Sidebar"
import { BarChart } from "@/components/tremor/BarChart"
import { Card } from "@/components/tremor/Card"
import { listOrders } from "@/lib/repo"
import { statusLabel, type OrderStatus } from "@/lib/status"

const kpis: { status: OrderStatus[]; label: string; hint: string }[] = [
  { status: ["new"], label: "Đơn mới", hint: "Vừa kéo từ sheet" },
  { status: ["missing_design", "missing_sku"], label: "Cần xử lý", hint: "Thiếu design hoặc SKU" },
  { status: ["ready"], label: "Sẵn sàng xuất", hint: "Đủ design và SKU" },
  { status: ["exported"], label: "Chờ tracking", hint: "Đã xuất CSV cho Mango" },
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
            <Card key={k.label}>
              <p className="text-sm text-gray-500">{k.label}</p>
              <p className="mt-1 text-3xl font-semibold text-gray-900">{n}</p>
              <p className="mt-1 text-xs text-gray-500">{k.hint}</p>
            </Card>
          )
        })}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <h2 className="text-sm font-medium text-gray-900">Đơn theo ngày</h2>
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
          <h2 className="text-sm font-medium text-gray-900">Theo trạng thái</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {(Object.keys(statusLabel) as OrderStatus[]).map((s) => (
              <li key={s} className="flex justify-between">
                <Link href={`/orders?status=${s}`} className="text-gray-700 hover:text-blue-600">
                  {statusLabel[s]}
                </Link>
                <span className="font-medium tabular-nums text-gray-900">
                  {orders.filter((o) => o.status === s).length}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  )
}
