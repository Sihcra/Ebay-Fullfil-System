import "server-only"
import type { DatabaseSync } from "node:sqlite"
import { DB_PATH, openDb } from "./schema.ts"

const g = globalThis as unknown as { __db?: DatabaseSync }

export function db(): DatabaseSync {
  g.__db ??= openDb(DB_PATH)
  return g.__db
}
