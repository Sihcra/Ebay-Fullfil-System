"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  RiDashboardLine,
  RiFileDownloadLine,
  RiImageLine,
  RiPriceTag3Line,
  RiSettings3Line,
  RiShoppingBag3Line,
  RiTruckLine,
} from "@remixicon/react"
import { cx } from "@/lib/cx"
import { focusRing } from "@/lib/focusRing"

const nav = [
  { href: "/", label: "Tổng quan", icon: RiDashboardLine },
  { href: "/orders", label: "Đơn hàng", icon: RiShoppingBag3Line },
  { href: "/designs", label: "Design", icon: RiImageLine },
  { href: "/skus", label: "Bảng SKU", icon: RiPriceTag3Line },
  { href: "/exports", label: "Xuất CSV", icon: RiFileDownloadLine },
  { href: "/tracking", label: "Tracking", icon: RiTruckLine },
  { href: "/settings", label: "Cài đặt", icon: RiSettings3Line },
]

export function Sidebar() {
  const pathname = usePathname()
  return (
    <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r border-gray-200 bg-gray-50 px-3 py-5">
      <div className="mb-6 px-2">
        <p className="text-sm font-semibold text-gray-900">Fulfill eBay</p>
        <p className="text-xs text-gray-500">eBay → Mango</p>
      </div>
      <nav aria-label="Điều hướng chính">
        <ul className="space-y-0.5">
          {nav.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href)
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition",
                    active
                      ? "bg-white font-medium text-blue-600 shadow-xs ring-1 ring-gray-200"
                      : "text-gray-700 hover:bg-gray-100 hover:text-gray-900",
                    focusRing,
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
      <p className="mt-auto rounded-md border border-amber-200 bg-amber-50 px-2 py-2 text-xs text-amber-900">
        Bản xem trước: dữ liệu mẫu, các nút chức năng chưa bật.
      </p>
    </aside>
  )
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  )
}
