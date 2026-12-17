import { RiFileExcel2Line, RiTruckLine } from "@remixicon/react"
import { DataTable } from "@/components/DataTable"
import { PageHeader } from "@/components/Sidebar"
import { Badge } from "@/components/tremor/Badge"
import { Button } from "@/components/tremor/Button"
import { listOrders } from "@/lib/repo"
import { statusLabel, statusVariant } from "@/lib/status"

export default function TrackingPage() {
  const rows = listOrders().filter((o) => ["exported", "tracking", "synced"].includes(o.status))
  return (
    <>
      <PageHeader
        title="Tracking"
        description="Tracking từ Mango được ghi ngược về file sheet đơn. Nhân viên tự cập nhật lên eBay."
        actions={
          <>
            <Button variant="secondary" disabled title="Chức năng sẽ làm sau">
              <RiTruckLine className="size-4" aria-hidden="true" />
              Lấy tracking từ Mango
            </Button>
            <Button disabled title="Chức năng sẽ làm sau">
              <RiFileExcel2Line className="size-4" aria-hidden="true" />
              Ghi vào sheet
            </Button>
          </>
        }
      />
      <DataTable
        rows={rows}
        rowKey={(o) => String(o.id)}
        empty="Chưa có đơn nào đã xuất."
        columns={[
          { label: "Order ID", cell: (o) => o.orderId },
          { label: "Store", cell: (o) => o.store },
          { label: "SKU Mango", cell: (o) => <span className="font-mono text-xs">{o.sku}</span> },
          {
            label: "Tracking",
            cell: (o) =>
              o.tracking ? <span className="font-mono text-xs">{o.tracking}</span> : <span className="text-gray-500">Chờ Mango</span>,
          },
          { label: "Trạng thái", cell: (o) => <Badge variant={statusVariant[o.status]}>{statusLabel[o.status]}</Badge> },
        ]}
      />
    </>
  )
}
