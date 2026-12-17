"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  RiDashboardLine,
  RiFileDownloadLine,
  RiImageLine,
  RiMoonLine,
  RiPriceTag3Line,
  RiSettings3Line,
  RiShoppingBag3Line,
  RiSunLine,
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
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-white/5 bg-gray-950 px-3 py-5 text-gray-300">
      <div className="mb-8 flex items-center gap-3 px-2">
        <span className="flex size-9 items-center justify-center rounded-lg bg-linear-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-900/40">
          <RiShoppingBag3Line className="size-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold text-white">Fulfill eBay</p>
          <p className="text-xs text-gray-400">eBay → Mango</p>
        </div>
        <button
          type="button"
          aria-label="Đổi giao diện sáng / tối"
          title="Đổi giao diện sáng / tối"
          className={cx(
            "ml-auto flex size-9 cursor-pointer items-center justify-center rounded-lg text-gray-400 transition-colors duration-150 hover:bg-white/10 hover:text-white",
            focusRing,
          )}
          onClick={() => {
            const dark = document.documentElement.classList.toggle("dark")
            localStorage.setItem("theme", dark ? "dark" : "light")
          }}
        >
          <RiMoonLine className="size-[18px] theme-dark:hidden" aria-hidden="true" />
          <RiSunLine className="hidden size-[18px] theme-dark:block" aria-hidden="true" />
        </button>
      </div>
      <p className="mb-2 px-2 text-[11px] font-medium uppercase tracking-wider text-gray-500">Menu</p>
      <nav aria-label="Điều hướng chính">
        <ul className="space-y-1">
          {nav.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href)
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-150",
                    active
                      ? "bg-white/10 font-medium text-white"
                      : "text-gray-400 hover:bg-white/5 hover:text-white",
                    focusRing,
                  )}
                >
                  {active && (
                    <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-blue-400" aria-hidden="true" />
                  )}
                  <Icon
                    className={cx("size-[18px] shrink-0", active ? "text-blue-400" : "text-gray-500 group-hover:text-gray-300")}
                    aria-hidden="true"
                  />
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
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
  const pathname = usePathname()
  const Icon = (nav.filter((n) => n.href === "/" ? pathname === "/" : pathname.startsWith(n.href)).at(-1) ?? nav[0]).icon
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="flex items-start gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-blue-600 shadow-sm ring-1 ring-gray-200">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">{title}</h1>
          {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  )
}
