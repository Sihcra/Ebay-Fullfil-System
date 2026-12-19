// Google Sheets REST client signed with a service account key (no extra dependency).
// No "server-only" import so scripts can use it too; it reads a secret file, so never import it from client code.
import { createSign } from "node:crypto"
import { readFileSync } from "node:fs"
import path from "node:path"

type ServiceAccount = { client_email: string; private_key: string; token_uri?: string }

export const GOOGLE_KEY_PATH =
  process.env.GOOGLE_KEY_PATH ?? path.join(process.cwd(), "secrets", "google.json")

// Sheets to read and write ITEM, Drive read-only to look inside design folders.
const SCOPE = "https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.readonly"
const API = "https://sheets.googleapis.com/v4/spreadsheets"

let cached: { token: string; exp: number } | null = null

function loadKey(): ServiceAccount {
  let raw: string
  try {
    raw = readFileSync(/*turbopackIgnore: true*/ GOOGLE_KEY_PATH, "utf8")
  } catch {
    throw new Error(`Không tìm thấy file khóa Google ở ${GOOGLE_KEY_PATH}`)
  }
  const key = JSON.parse(raw) as ServiceAccount
  if (!key.client_email || !key.private_key) throw new Error("File khóa Google không phải khóa service account.")
  return key
}

/** Email the sheets must be shared with, or null when no key is set up. */
export function serviceAccountEmail(): string | null {
  try {
    return loadKey().client_email
  } catch {
    return null
  }
}

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url")

async function accessToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  if (cached && cached.exp - 60 > now) return cached.token
  const key = loadKey()
  const tokenUri = key.token_uri ?? "https://oauth2.googleapis.com/token"
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))
  const claims = b64url(JSON.stringify({ iss: key.client_email, scope: SCOPE, aud: tokenUri, iat: now, exp: now + 3600 }))
  const sig = createSign("RSA-SHA256").update(`${head}.${claims}`).sign(key.private_key)
  const res = await fetch(tokenUri, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${head}.${claims}.${b64url(sig)}`,
    }),
  })
  const body = (await res.json()) as { access_token?: string; expires_in?: number; error_description?: string }
  if (!res.ok || !body.access_token) throw new Error(`Google từ chối khóa: ${body.error_description ?? res.status}`)
  cached = { token: body.access_token, exp: now + (body.expires_in ?? 3600) }
  return cached.token
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { authorization: `Bearer ${await accessToken()}`, "content-type": "application/json", ...init?.headers },
  })
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { error?: { message?: string } } | null
    const msg = err?.error?.message ?? res.statusText
    if (res.status === 403 || res.status === 404) {
      throw new Error(`Không mở được sheet (${res.status}). Hãy share sheet cho ${serviceAccountEmail()} với quyền Editor. Chi tiết: ${msg}`)
    }
    throw new Error(`Google Sheets lỗi ${res.status}: ${msg}`)
  }
  return (await res.json()) as T
}

/** "https://docs.google.com/spreadsheets/d/<id>/edit..." or a bare id -> id. */
export function spreadsheetIdFrom(input: string): string | null {
  const m = input.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/)
  if (m) return m[1]
  return /^[a-zA-Z0-9_-]{20,}$/.test(input.trim()) ? input.trim() : null
}

const quoteTab = (tab: string) => `'${tab.replace(/'/g, "''")}'`

export async function spreadsheetInfo(id: string) {
  const r = await call<{ properties: { title: string; locale?: string }; sheets: { properties: { sheetId: number; title: string; gridProperties: { rowCount: number; columnCount: number } } }[] }>(
    `${API}/${id}?fields=properties(title,locale),sheets.properties(sheetId,title,gridProperties)`,
  )
  return { title: r.properties.title, locale: r.properties.locale, tabs: r.sheets.map((s) => s.properties) }
}

/** All values of a tab (or A1 range inside it) as strings, formatted as shown in the sheet. */
export async function readTab(id: string, tab: string, range = ""): Promise<string[][]> {
  const a1 = encodeURIComponent(range ? `${quoteTab(tab)}!${range}` : quoteTab(tab))
  const r = await call<{ values?: string[][] }>(`${API}/${id}/values/${a1}?valueRenderOption=FORMATTED_VALUE`)
  return r.values ?? []
}

/** Write one cell, e.g. a tracking number. `cell` is A1 like "Q12". */
export async function writeCell(id: string, tab: string, cell: string, value: string): Promise<void> {
  const a1 = encodeURIComponent(`${quoteTab(tab)}!${cell}`)
  await call(`${API}/${id}/values/${a1}?valueInputOption=RAW`, {
    method: "PUT",
    body: JSON.stringify({ values: [[value]] }),
  })
}

/**
 * Append rows after the last row of a tab, entered as if typed in the sheet, so an item number
 * lands as a plain number like the rows people type (RAW would store it as text with a leading ').
 */
export async function appendRows(id: string, tab: string, rows: string[][]): Promise<{ updatedRange?: string }> {
  const a1 = encodeURIComponent(`${quoteTab(tab)}!A1`)
  const r = await call<{ updates?: { updatedRange?: string } }>(
    `${API}/${id}/values/${a1}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    { method: "POST", body: JSON.stringify({ values: rows }) },
  )
  return { updatedRange: r.updates?.updatedRange }
}

export type DriveItem = { id: string; name: string; mimeType: string; width?: number; height?: number }

/** Files directly inside a Drive folder (the folder must be shared with the service account or "anyone with the link"). */
export async function listDriveFolder(folderId: string): Promise<DriveItem[]> {
  const q = encodeURIComponent(`'${folderId.replace(/'/g, "")}' in parents and trashed = false`)
  const r = await call<{ files: { id: string; name: string; mimeType: string; imageMediaMetadata?: { width?: number; height?: number } }[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,imageMediaMetadata(width,height))&pageSize=100&supportsAllDrives=true&includeItemsFromAllDrives=true`,
  )
  return r.files.map((f) => ({ id: f.id, name: f.name, mimeType: f.mimeType, width: f.imageMediaMetadata?.width, height: f.imageMediaMetadata?.height }))
}

export type DriveRevision = { id: string; modifiedTime: string; exportLinks?: Record<string, string> }

/** Saved versions of a Drive file, oldest first (Google keeps fewer of the old ones as they age). */
export async function driveRevisions(fileId: string): Promise<DriveRevision[]> {
  const out: DriveRevision[] = []
  let page = ""
  do {
    const r = await call<{ revisions: DriveRevision[]; nextPageToken?: string }>(
      `https://www.googleapis.com/drive/v3/files/${fileId}/revisions?fields=nextPageToken,revisions(id,modifiedTime,exportLinks)&pageSize=200${page ? `&pageToken=${page}` : ""}`,
    )
    out.push(...r.revisions)
    page = r.nextPageToken ?? ""
  } while (page)
  return out
}

/** Download one export of a revision (e.g. its xlsx link) as bytes. */
export async function driveDownload(url: string): Promise<Buffer> {
  const res = await fetch(url, { headers: { authorization: `Bearer ${await accessToken()}` } })
  if (!res.ok) throw new Error(`Tải bản cũ lỗi ${res.status}`)
  return Buffer.from(await res.arrayBuffer())
}

/** Write many single cells in one request, entered as if typed (so "2026-12-19" becomes a date). */
export async function writeCells(id: string, tab: string, cells: { cell: string; value: string }[]): Promise<void> {
  if (cells.length === 0) return
  await call(`${API}/${id}/values:batchUpdate`, {
    method: "POST",
    body: JSON.stringify({
      valueInputOption: "USER_ENTERED",
      data: cells.map((c) => ({ range: `${quoteTab(tab)}!${c.cell}`, values: [[c.value]] })),
    }),
  })
}
