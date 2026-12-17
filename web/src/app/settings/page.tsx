import { DataTable } from "@/components/DataTable"
import { PageHeader } from "@/components/Sidebar"
import { Button } from "@/components/tremor/Button"
import { Card } from "@/components/tremor/Card"
import { Input } from "@/components/tremor/Input"
import { SelectNative } from "@/components/tremor/SelectNative"
import { listSources } from "@/lib/repo"

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Cài đặt" description="Nguồn đơn, kết nối Google và Mango." />

      <h2 className="mb-3 text-sm font-medium text-gray-900">File sheet đơn theo store</h2>
      <DataTable
        rows={listSources()}
        rowKey={(s) => s.name}
        toolbar={
          <>
            <Input placeholder="Tên store" aria-label="Tên store" className="w-40" />
            <Input placeholder="Link Google Sheet" aria-label="Link Google Sheet" className="w-96" />
            <Button disabled title="Chức năng sẽ làm sau">Thêm file</Button>
          </>
        }
        columns={[
          { label: "Store", cell: (s) => s.name },
          {
            label: "Link",
            cell: (s) => (
              <a href={`https://docs.google.com/spreadsheets/d/${s.spreadsheet_id}`} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                Mở sheet
              </a>
            ),
          },
          { label: "Lần đồng bộ cuối", cell: (s) => s.last_sync ?? "Chưa đồng bộ" },
          { label: "Số dòng", cell: (s) => s.rows, className: "text-right tabular-nums" },
        ]}
      />

      <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-sm font-medium text-gray-900">Google (service account)</h2>
          <p className="mt-1 text-sm text-gray-500">
            Share các file sheet cho email robot này với quyền Editor để hệ thống đọc đơn và ghi tracking.
          </p>
          <Input className="mt-4" readOnly value="Chưa cấu hình" aria-label="Email service account" />
        </Card>
        <Card>
          <h2 className="text-sm font-medium text-gray-900">Mango</h2>
          <p className="mt-1 text-sm text-gray-500">API key lưu trong file .env trên máy, không hiện ở đây.</p>
          <label className="mt-4 block text-sm text-gray-700" htmlFor="line">Line mặc định</label>
          <SelectNative id="line" className="mt-1" defaultValue="FASTUS">
            <option>FASTUS</option>
          </SelectNative>
          <label className="mt-3 block text-sm text-gray-700" htmlFor="ship">Phương thức ship mặc định</label>
          <SelectNative id="ship" className="mt-1" defaultValue="standard">
            <option>standard</option>
          </SelectNative>
        </Card>
      </div>
    </>
  )
}
