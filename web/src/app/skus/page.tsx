import { DataTable } from "@/components/DataTable"
import { PageHeader } from "@/components/Sidebar"
import { Button } from "@/components/tremor/Button"
import { Input } from "@/components/tremor/Input"
import { SelectNative } from "@/components/tremor/SelectNative"
import { listSkus } from "@/lib/repo"

export default function SkusPage() {
  return (
    <>
      <PageHeader
        title="Bảng SKU"
        description="Map màu + size của đơn eBay sang SKU Mango. Nguồn: tab SizeTT."
        actions={
          <>
            <Button variant="secondary" disabled title="Chức năng sẽ làm sau">Nhập từ SizeTT</Button>
            <Button disabled title="Chức năng sẽ làm sau">Thêm dòng</Button>
          </>
        }
      />
      <DataTable
        rows={listSkus()}
        rowKey={(s) => s.key}
        toolbar={
          <>
            <Input type="search" placeholder="Tìm màu, size hoặc SKU" aria-label="Tìm SKU" className="w-72" />
            <SelectNative aria-label="Chọn line" className="w-40" defaultValue="FASTUS">
              <option>FASTUS</option>
            </SelectNative>
          </>
        }
        columns={[
          { label: "Màu + Size (eBay)", cell: (s) => s.label },
          { label: "SKU Mango", cell: (s) => <span className="font-mono text-xs">{s.sku}</span> },
          { label: "Line", cell: (s) => s.line },
        ]}
      />
    </>
  )
}
