"use server"

import { revalidatePath } from "next/cache"
import { previewMunDesign, writeMunDesign } from "@/lib/munSync"

const valid = (...s: unknown[]) => s.every((x) => typeof x === "string" && x.length < 2000)

export async function previewMunAction(title: string, folder: string) {
  if (!valid(title, folder)) return { ok: false as const, error: "Dữ liệu không hợp lệ." }
  return previewMunDesign(title, folder)
}

export async function writeMunAction(title: string, folder: string) {
  if (!valid(title, folder)) return { ok: false as const, error: "Dữ liệu không hợp lệ." }
  const res = await writeMunDesign(title, folder)
  if (res.ok) revalidatePath("/", "layout")
  return res
}
