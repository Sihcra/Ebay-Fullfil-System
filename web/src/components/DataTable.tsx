import { RiInboxLine } from "@remixicon/react"
import { Card } from "@/components/tremor/Card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRoot,
  TableRow,
} from "@/components/tremor/Table"

export type Column<T> = { label: string; cell: (row: T) => React.ReactNode; className?: string }

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  toolbar,
  empty = "Chưa có dữ liệu.",
}: {
  rows: T[]
  columns: Column<T>[]
  rowKey: (row: T) => string
  toolbar?: React.ReactNode
  empty?: string
}) {
  return (
    <Card className="p-0">
      {toolbar && <div className="flex flex-wrap items-center gap-3 border-b border-gray-200 p-4">{toolbar}</div>}
      <TableRoot>
        <Table>
          <TableHead>
            <TableRow>
              {columns.map((c, i) => (
                <TableHeaderCell key={c.label} className={i === 0 ? "pl-4" : c.className}>
                  {c.label}
                </TableHeaderCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={columns.length} className="py-12 text-center text-gray-500">
                  <RiInboxLine className="mx-auto mb-2 size-8 text-gray-300" aria-hidden="true" />
                  {empty}
                </TableCell>
              </TableRow>
            )}
            {rows.map((r) => (
              <TableRow key={rowKey(r)}>
                {columns.map((c, i) => (
                  <TableCell key={c.label} className={i === 0 ? "pl-4 font-medium text-gray-900" : c.className}>
                    {c.cell(r)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableRoot>
    </Card>
  )
}

export function FileLink({ url }: { url: string | null }) {
  if (!url) return <span className="text-red-600">Thiếu</span>
  return (
    <a href={url} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
      Mở file
    </a>
  )
}
