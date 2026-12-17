import { DataTable, FileLink } from "@/components/DataTable"
import { PageHeader } from "@/components/Sidebar"
import { Badge } from "@/components/tremor/Badge"
import { Card } from "@/components/tremor/Card"
import { Button } from "@/components/tremor/Button"
import { Input } from "@/components/tremor/Input"
import { listDesigns } from "@/lib/repo"
import { MunDesignForm } from "./MunDesignForm"
import { MunScan } from "./MunScan"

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
      <Card className="mb-6">
        <h2 className="text-sm font-medium text-gray-900">Lấy design từ Mun</h2>
        <p className="mt-1 text-sm text-gray-500">
          App đọc các task Review và Done trên Mun, lấy item number, khổ in S/L và màu ở cuối title, chọn đúng file trong thư mục Drive. Bạn xem lại
          rồi bấm Ghi, các dòng được thêm vào cuối tab ITEM.
        </p>
        <MunScan />
        <h3 className="mt-6 text-sm font-medium text-gray-900">Nhập tay một task</h3>
        <p className="mt-1 text-sm text-gray-500">
          Dán title của task Mun (kết thúc bằng item number-S hoặc L-màu) và link thư mục Drive. S lấy ảnh khổ thường, L lấy ảnh 4800x5400 và ghi
          &quot;large&quot; ở cột E. App xem trước dòng sẽ ghi, bấm Ghi thì dòng được thêm vào cuối tab ITEM.
        </p>
        <MunDesignForm />
      </Card>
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
