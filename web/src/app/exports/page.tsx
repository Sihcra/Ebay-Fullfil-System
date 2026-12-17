import { DataTable } from "@/components/DataTable"
import { PageHeader } from "@/components/Sidebar"
import { Callout } from "@/components/tremor/Callout"
import { listExports, listOrders } from "@/lib/repo"
import { ExportReadyButton } from "./ExportReadyButton"

export default function ExportsPage() {
  const ready = listOrders().filter((o) => o.status === "ready").map((o) => o.id)
  return (
    <>
      <PageHeader
        title="Xuất CSV"
        description="File CSV theo đúng 35 cột của Sheet26, mỗi sản phẩm một dòng, để upload lên Mango."
        actions={<ExportReadyButton ids={ready} />}
      />
      <Callout title="Đơn đã xuất sẽ không bị xuất lại" className="mb-6">
        Nút trên chỉ xuất đơn Sẵn sàng. Muốn xuất lại đơn đã xuất, chọn đơn đó ở trang Đơn hàng rồi bấm Xuất CSV.
      </Callout>
      <DataTable
        rows={listExports()}
        rowKey={(e) => String(e.id)}
        columns={[
          { label: "Mã lần xuất", cell: (e) => `EXP-${String(e.id).padStart(4, "0")}` },
          { label: "Thời gian", cell: (e) => e.created_at },
          { label: "Số đơn", cell: (e) => e.orders, className: "text-right tabular-nums" },
          { label: "Line", cell: (e) => e.line },
          {
            label: "File",
            cell: (e) => (
              <a href={`/exports/${e.id}`} className="text-blue-600 hover:underline">
                Tải {e.file_name}
              </a>
            ),
          },
        ]}
      />
    </>
  )
}
