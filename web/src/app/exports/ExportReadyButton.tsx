"use client"

import { useState, useTransition } from "react"
import { RiFileDownloadLine } from "@remixicon/react"
import { Button } from "@/components/tremor/Button"
import { exportOrdersAction } from "../orders/actions"

export function ExportReadyButton({ ids }: { ids: number[] }) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  return (
    <div className="flex items-center gap-3">
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <Button
        disabled={ids.length === 0}
        isLoading={pending}
        loadingText="Đang xuất..."
        onClick={() =>
          startTransition(async () => {
            const res = await exportOrdersAction(ids)
            if (res.ok) window.open(`/exports/${res.id}`, "_self") // file download, not a page
            else setError(res.error)
          })
        }
      >
        <RiFileDownloadLine className="size-4" aria-hidden="true" />
        Xuất {ids.length} đơn sẵn sàng
      </Button>
    </div>
  )
}
