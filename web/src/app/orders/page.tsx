import { PageHeader } from "@/components/Sidebar"
import { listOrders, listSources } from "@/lib/repo"
import { OrdersTable } from "./OrdersTable"

export default async function OrdersPage({ searchParams }: PageProps<"/orders">) {
  const { status } = await searchParams
  return (
    <>
      <PageHeader
        title="Đơn hàng"
        description="Đơn kéo từ các file sheet store. Chọn đơn sẵn sàng để xuất CSV cho Mango."
      />
      <OrdersTable orders={listOrders()} sources={listSources().map((s) => ({ id: s.id, name: s.name }))} initialStatus={typeof status === "string" ? status : ""} />
    </>
  )
}
