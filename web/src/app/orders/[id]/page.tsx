import Link from "next/link"
import { notFound } from "next/navigation"
import { RiArrowLeftLine } from "@remixicon/react"
import { PageHeader } from "@/components/Sidebar"
import { Badge } from "@/components/tremor/Badge"
import { Callout } from "@/components/tremor/Callout"
import { Card } from "@/components/tremor/Card"
import { hasPendingItemLinks, shirtColors } from "@/lib/itemColor"
import { getOrderDetail, orderLines } from "@/lib/repo"
import { driveThumb, mangoLabel, orderHref, mangoVariant, statusLabel, statusVariant, type OrderStatus } from "@/lib/status"
import { ColorPicker, ColorSaveMessage, OrderColorProvider, SaveColorButton } from "./OrderColor"
import { OrderEditForm } from "./OrderEditForm"

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-2 py-1.5 text-sm">
      <dt className="text-gray-500">{label}</dt>
      <dd className="min-w-0 break-words text-gray-900">{children || <span className="text-gray-400">Không có</span>}</dd>
    </div>
  )
}

function DesignImage({ label, url }: { label: string; url: string | null }) {
  const thumb = driveThumb(url)
  return (
    <figure className="flex flex-col gap-1">
      <figcaption className="text-xs text-gray-500">{label}</figcaption>
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" className="block rounded-md border border-gray-200 bg-gray-50 p-1 hover:border-blue-400">
          {thumb ? (
            // eslint-disable-next-line @next/next/no-img-element -- Drive thumbnail, not a local asset
            <img src={thumb} alt={label} referrerPolicy="no-referrer" className="h-40 w-40 object-contain" loading="lazy" />
          ) : (
            <span className="block w-40 truncate p-2 text-xs text-blue-600">{url}</span>
          )}
        </a>
      ) : (
        <div className="flex h-40 w-40 items-center justify-center rounded-md border border-dashed border-gray-300 text-xs text-gray-400">
          Chưa có
        </div>
      )}
    </figure>
  )
}

export default async function OrderPage({ params, searchParams }: PageProps<"/orders/[id]">) {
  const { id } = await params
  const { item } = await searchParams
  // Old links used the app's row number; new ones use the eBay order ID ("13-15569-03803").
  const lines = /^\d+$/.test(id) ? [] : orderLines(id)
  const line = lines.find((l) => l.item_number === item) ?? lines[0]
  const detail = /^\d+$/.test(id) ? getOrderDetail(Number(id)) : line ? getOrderDetail(line.id) : null
  if (!detail) notFound()
  const { row, resolved: r, design, exports } = detail
  const status = r.status as OrderStatus

  return (
    <OrderColorProvider orderId={row.id} colors={shirtColors()} saved={r.color ?? ""} inItem={Boolean(design?.color)} suggestion={r.colorSuggestion}>
      <Link href="/orders" className="mb-3 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-900">
        <RiArrowLeftLine className="size-4" aria-hidden="true" /> Đơn hàng
      </Link>
      <PageHeader
        title={`Đơn ${row.order_id}`}
        description={[row.title, [row.store, row.order_date].filter(Boolean).join(" · ")].filter(Boolean).join(" — ")}
        actions={
          <div className="flex items-center gap-3">
            <SaveColorButton />
            <Badge variant={statusVariant[status]}>{statusLabel[status]}</Badge>
          </div>
        }
      />
      <ColorSaveMessage />
      {lines.length > 1 && (
        <nav aria-label="Các item trong đơn" className="mb-6 flex flex-wrap gap-2 text-sm">
          {lines.map((l) => (
            <Link
              key={l.id}
              href={orderHref(row.order_id, l.item_number, true)}
              aria-current={l.id === row.id ? "page" : undefined}
              className={`rounded-md border px-2 py-1 ${l.id === row.id ? "border-blue-500 text-blue-700" : "border-gray-200 text-gray-600 hover:border-gray-400"}`}
            >
              Item {l.item_number}
            </Link>
          ))}
        </nav>
      )}

      {row.buyer_note?.trim() && (
        <Callout variant="warning" title="Ghi chú của khách" className="mb-6">
          <span className="whitespace-pre-wrap">{row.buyer_note.trim()}</span>
        </Callout>
      )}
      {r.review && (
        <Callout variant="error" title="Cần xem xét" className="mb-6">
          {r.review.replace(/\.+$/, "")}. Sửa thông tin bên dưới, hoặc đánh dấu &quot;Đã xem xét xong&quot; để cho phép xuất CSV.
        </Callout>
      )}
      {row.review_ok === 1 && (
        <Callout variant="neutral" title="Đã xem xét xong" className="mb-6">
          Đơn này được đánh dấu đã xem xét, app không giữ lại nữa.
        </Callout>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card>
          <h2 className="mb-2 text-sm font-medium text-gray-900">Sản phẩm và design</h2>
          <div className="mb-3 flex gap-3">
            <DesignImage label="Mặt trước" url={r.front_url} />
            <DesignImage label="Mặt sau" url={r.back_url} />
          </div>
          <dl className="divide-y divide-gray-100">
            <Field label="Tên sản phẩm">{row.title}</Field>
            <Field label="Item number">{row.item_number}</Field>
            <Field label="Màu áo">
              <ColorPicker />
              <span className="mt-1 block text-xs text-gray-500">
                {[
                  `ITEM: ${design ? design.color || "chưa ghi" : "chưa có item"}`,
                  row.color_manual && `đơn: ${row.color_manual}`,
                  row.color && `đoán từ tên: ${row.color}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </Field>
            <Field label="Size">{row.size}</Field>
            <Field label="Số lượng">{row.quantity}</Field>
            <Field label="SKU Mango">
              {r.sku ? <span className="font-mono">{r.sku}</span> : <span className="text-red-600">Chưa có</span>}
              {row.sku && <span className="ml-2 text-xs text-gray-500">(nhập tay)</span>}
            </Field>
            <Field label="Khổ in">{r.production_config === "large" ? "Lớn" : "Thường"}</Field>
            <Field label="Ghi chú ITEM">{design?.note}</Field>
          </dl>
        </Card>

        <Card>
          <h2 className="mb-2 text-sm font-medium text-gray-900">Khách và địa chỉ</h2>
          <dl className="divide-y divide-gray-100">
            <Field label="Tên">{[row.first_name, row.last_name].filter(Boolean).join(" ")}</Field>
            <Field label="Điện thoại">{row.phone}</Field>
            <Field label="Địa chỉ 1">{row.address1}</Field>
            <Field label="Địa chỉ 2">{row.address2}</Field>
            <Field label="Thành phố">{row.city}</Field>
            <Field label="Bang, zip">{[row.state, row.zip].filter(Boolean).join(" ")}</Field>
            <Field label="Quốc gia">{row.country}</Field>
          </dl>
          <h2 className="mt-4 mb-2 text-sm font-medium text-gray-900">eBay và sheet</h2>
          <dl className="divide-y divide-gray-100">
            <Field label="Store">{row.store}</Field>
            <Field label="Ngày bán">{row.order_date}</Field>
            <Field label="Transaction ID">{row.transaction_id}</Field>
            <Field label="Ship service">{row.ship_service}</Field>
            <Field label="Dòng trong sheet">{row.sheet_row}</Field>
            <Field label="TRẠNG THÁI sheet">{row.sheet_status}</Field>
          </dl>
        </Card>

        <Card>
          <h2 className="mb-2 text-sm font-medium text-gray-900">Mango và tracking</h2>
          <dl className="divide-y divide-gray-100">
            <Field label="Trên Mango">
              {row.mango_status ? (
                <Badge variant={mangoVariant(row.mango_status)}>{mangoLabel[row.mango_status] ?? row.mango_status}</Badge>
              ) : (
                <span className="text-gray-400">Chưa kiểm tra</span>
              )}
            </Field>
            <Field label="Lý do từ chối">{row.mango_note}</Field>
            <Field label="Kiểm tra lúc">{row.mango_checked_at}</Field>
            <Field label="Tracking">{row.tracking && <span className="font-mono">{row.tracking}</span>}</Field>
          </dl>
          <h2 className="mt-4 mb-2 text-sm font-medium text-gray-900">Các lần xuất CSV</h2>
          {exports.length === 0 ? (
            <p className="text-sm text-gray-400">Chưa xuất lần nào.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {exports.map((e) => (
                <li key={e.id}>
                  <a href={`/exports/${e.id}`} className="text-blue-600 hover:underline">
                    {e.file_name}
                  </a>{" "}
                  <span className="text-gray-500">{e.created_at}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-4">
        <h2 className="text-sm font-medium text-gray-900">Sửa đơn</h2>
        <p className="mt-1 text-sm text-gray-500">
          Ô SKU, khổ in và link design để trống thì app lấy theo ITEM và SizeTT. Điền vào thì giá trị bạn nhập được ưu tiên.
        </p>
        <OrderEditForm
          key={row.color_manual ?? ""}
          id={row.id}
          initial={{
            first_name: row.first_name ?? "",
            last_name: row.last_name ?? "",
            phone: row.phone ?? "",
            address1: row.address1 ?? "",
            address2: row.address2 ?? "",
            city: row.city ?? "",
            state: row.state ?? "",
            zip: row.zip ?? "",
            country: row.country ?? "",
            size: row.size ?? "",
            quantity: String(row.quantity),
            color_manual: row.color_manual ?? "",
            sku: row.sku ?? "",
            production_config: row.production_config ?? "",
            front_url: row.front_url ?? "",
            back_url: row.back_url ?? "",
            mockup_front_url: row.mockup_front_url ?? "",
            mockup_back_url: row.mockup_back_url ?? "",
            note: row.note ?? "",
            review_ok: row.review_ok === 1,
          }}
          fallback={{
            color_manual: design?.color || (r.colorSuggestion ? `Gợi ý: ${r.colorSuggestion}` : ""),
            sku: r.sku ?? "",
            front_url: design?.front_url ?? "",
            back_url: design?.back_url ?? "",
            mockup_front_url: design?.mockup_front_url ?? "",
            mockup_back_url: design?.mockup_back_url ?? "",
          }}
          canRelease={Boolean(r.review) || row.review_ok === 1}
          suggestedColor={r.colorSuggestion}
          pendingItem={hasPendingItemLinks(row.id)}
        />
      </Card>
    </OrderColorProvider>
  )
}
