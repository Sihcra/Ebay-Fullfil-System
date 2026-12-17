import { DataTable, FileLink } from "@/components/DataTable"
import { PageHeader } from "@/components/Sidebar"
import { Badge } from "@/components/tremor/Badge"
import { Button } from "@/components/tremor/Button"
import { Input } from "@/components/tremor/Input"
import { listDesigns } from "@/lib/repo"

export default function DesignsPage() {
  return (
    <>
      <PageHeader
        title="Design"
        description="Link file in theo eBay item number (khác order number). Nhập từ tab ITEM."
        actions={
          <>
            <Button variant="secondary" disabled title="Chức năng sẽ làm sau">Nhập từ sheet ITEM</Button>
            <Button disabled title="Chức năng sẽ làm sau">Thêm design</Button>
          </>
        }
      />
      <DataTable
        rows={listDesigns()}
        rowKey={(d) => d.item_number}
        toolbar={<Input type="search" placeholder="Tìm item number" aria-label="Tìm design" className="w-72" />}
        columns={[
          { label: "Item number", cell: (d) => d.item_number },
          { label: "Tên mẫu", cell: (d) => d.title ?? "" },
          { label: "Front", cell: (d) => <FileLink url={d.front_url} /> },
          { label: "Back", cell: (d) => (d.back_url ? <FileLink url={d.back_url} /> : <span className="text-gray-500">Không in</span>) },
          { label: "Mockup front", cell: (d) => (d.mockup_front_url ? <FileLink url={d.mockup_front_url} /> : <span className="text-gray-500">Không có</span>) },
          { label: "Mockup back", cell: (d) => (d.mockup_back_url ? <FileLink url={d.mockup_back_url} /> : <span className="text-gray-500">Không có</span>) },
          {
            label: "Tình trạng",
            cell: (d) => (d.front_url || d.back_url ? <Badge variant="success">Đủ file in</Badge> : <Badge variant="error">Thiếu file in</Badge>),
          },
        ]}
      />
    </>
  )
}
