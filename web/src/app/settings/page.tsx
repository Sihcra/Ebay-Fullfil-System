import { DataTable } from "@/components/DataTable"
import { PageHeader } from "@/components/Sidebar"
import { Card } from "@/components/tremor/Card"
import { Input } from "@/components/tremor/Input"
import { SelectNative } from "@/components/tremor/SelectNative"
import { listSources } from "@/lib/repo"
import { serviceAccountEmail } from "@/lib/sheets"
import { AddSourceForm } from "./AddSourceForm"
import { CatalogForm } from "./CatalogForm"
import { catalogSheetId } from "@/lib/catalog"

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Cài đặt" description="Nguồn đơn, kết nối Google và Mango." />

      <h2 className="mb-3 text-sm font-medium text-gray-900">File sheet đơn</h2>
      <DataTable
        rows={listSources()}
        rowKey={(s) => s.name}
        toolbar={<AddSourceForm />}
        columns={[
          { label: "File", cell: (s) => s.name },
          { label: "Tab", cell: (s) => s.tab },
          { label: "Từ dòng", cell: (s) => s.start_row ?? 2, className: "text-right tabular-nums" },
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
        <Card className="lg:col-span-2">
          <h2 className="text-sm font-medium text-gray-900">Design và mã SKU (tab ITEM và SizeTT)</h2>
          <p className="mt-1 text-sm text-gray-500">
            ITEM cho link design, màu áo và khổ in theo item number. SizeTT cho mã SKU Mango theo màu + size. Mỗi lần
            kéo đơn, app đọc lại hai tab này.
          </p>
          <CatalogForm current={catalogSheetId()} />
        </Card>
        <Card>
          <h2 className="text-sm font-medium text-gray-900">Google (service account)</h2>
          <p className="mt-1 text-sm text-gray-500">
            Share các file sheet cho email robot này với quyền Editor để hệ thống đọc đơn và ghi tracking.
          </p>
          <Input className="mt-4" readOnly value={serviceAccountEmail() ?? "Chưa có file secrets/google.json"} aria-label="Email service account" />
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
