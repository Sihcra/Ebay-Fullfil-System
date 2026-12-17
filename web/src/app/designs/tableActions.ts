"use server"

import { searchDesigns } from "@/lib/repo"

export async function searchDesignsAction(q: string, page: number) {
  if (typeof q !== "string" || q.length > 200 || !Number.isInteger(page) || page < 1) return { rows: [], total: 0 }
  return searchDesigns(q, page)
}
