import { getExportCsv } from "@/lib/repo"

export async function GET(_req: Request, { params }: RouteContext<"/exports/[id]">) {
  const { id } = await params
  const file = Number.isInteger(Number(id)) ? getExportCsv(Number(id)) : undefined
  if (!file) return new Response("Không tìm thấy file xuất.", { status: 404 })
  return new Response(file.csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${file.file_name}"`,
    },
  })
}
