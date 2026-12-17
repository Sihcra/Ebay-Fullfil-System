"use server"

import { revalidatePath } from "next/cache"
import { findMunDesigns, previewMunDesign, writeMunDesign, writeMunTasks } from "@/lib/munSync"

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

export async function findMunAction() {
  return findMunDesigns()
}

export async function writeMunTasksAction(taskIds: string[]) {
  if (!Array.isArray(taskIds) || taskIds.length > 500 || !taskIds.every((x) => typeof x === "string" && /^[\w-]{1,64}$/.test(x))) {
    return { ok: false as const, error: "Dữ liệu không hợp lệ." }
  }
  const res = await writeMunTasks(taskIds)
  if (res.ok) revalidatePath("/", "layout")
  return res
}
