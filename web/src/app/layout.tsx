import type { Metadata } from "next"
import { Geist } from "next/font/google"
import { connection } from "next/server"
import { Sidebar } from "@/components/Sidebar"
import "./globals.css"

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin", "vietnamese"] })

export const metadata: Metadata = {
  title: "Fulfill eBay → Mango",
  description: "Quản lý đơn eBay và xuất file fulfill cho Mango",
}

// Local single-user app reading a live SQLite file: render every page per request.
export const instant = false

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection()
  return (
    <html lang="vi" className={`${geist.variable} h-full antialiased`}>
      <body className="flex min-h-full bg-gray-50 text-gray-900">
        <Sidebar />
        <main className="min-w-0 flex-1 px-8 py-8 lg:px-10">{children}</main>
      </body>
    </html>
  )
}
