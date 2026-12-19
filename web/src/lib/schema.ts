import { mkdirSync } from "node:fs"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS sheet_sources (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  spreadsheet_id TEXT NOT NULL UNIQUE,
  tab TEXT NOT NULL DEFAULT 'ORDER',
  start_row INTEGER,              -- first sheet row to read; null = row 2
  item_tab TEXT,                  -- the sheet's own design tab (e.g. "ITEM"); null = none
  last_sync TEXT
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  source_id INTEGER REFERENCES sheet_sources(id),
  order_id TEXT NOT NULL,
  item_number TEXT NOT NULL,
  line_no INTEGER NOT NULL DEFAULT 1,
  order_date TEXT,
  first_name TEXT, last_name TEXT,
  address1 TEXT, address2 TEXT, city TEXT, state TEXT, zip TEXT, country TEXT, phone TEXT,
  style TEXT, color TEXT, size TEXT,
  quantity INTEGER NOT NULL DEFAULT 1,
  sku TEXT,                       -- manual override; null = use sku_map
  production_config TEXT NOT NULL DEFAULT '',
  front_url TEXT, back_url TEXT,  -- manual override; null = use designs
  mockup_front_url TEXT, mockup_back_url TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  tracking TEXT,
  store TEXT,                     -- "Profile" column of the order sheet
  title TEXT,                     -- eBay item title
  transaction_id TEXT,
  ship_service TEXT,
  sheet_row INTEGER,              -- row in the sheet, for writing tracking back
  sheet_status TEXT,              -- "TRẠNG THÁI" column as last pulled
  mango_status TEXT,              -- Mango order status at last check; 'missing' = not on Mango
  mango_checked_at TEXT,
  mango_note TEXT,                -- why Mango rejected it, e.g. "ip_violation"
  review_ok INTEGER NOT NULL DEFAULT 0, -- 1 = a person checked a "Cần xem xét" order and released it
  note TEXT,                      -- free note typed in the app
  color_manual TEXT,              -- shirt color typed in the app; wins over ITEM
  sheet_color TEXT,               -- color from a staff sheet's "Variations"; wins over ITEM when SizeTT knows it
  buyer_note TEXT,                -- note the buyer wrote at checkout, from the sheet
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (source_id, order_id, item_number, line_no)
);

CREATE TABLE IF NOT EXISTS designs (
  item_number TEXT PRIMARY KEY,
  title TEXT,
  front_url TEXT, back_url TEXT,
  mockup_front_url TEXT, mockup_back_url TEXT,
  color TEXT,                     -- ITEM column F, e.g. "S ASH"
  note TEXT,                      -- ITEM column E: "large" or a note that needs review
  design_date TEXT                -- yyyy-mm-dd from ITEM's DATE column, or the day the app added the design
);

-- A staff sheet's own ITEM tab (each person keeps their own design files).
-- For that sheet's orders a value here wins over the shared designs table.
CREATE TABLE IF NOT EXISTS source_designs (
  source_id INTEGER NOT NULL REFERENCES sheet_sources(id),
  item_number TEXT NOT NULL,
  front_url TEXT, back_url TEXT,
  mockup_front_url TEXT, mockup_back_url TEXT,
  color TEXT,
  note TEXT,
  PRIMARY KEY (source_id, item_number)
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sku_map (
  key TEXT PRIMARY KEY,           -- normalized "color size", see match.ts
  label TEXT NOT NULL,            -- as written in SizeTT
  sku TEXT NOT NULL,
  line TEXT NOT NULL DEFAULT 'FASTUS'
);

CREATE TABLE IF NOT EXISTS exports (
  id INTEGER PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  line TEXT NOT NULL,
  file_name TEXT NOT NULL,
  csv TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS export_items (
  export_id INTEGER NOT NULL REFERENCES exports(id),
  order_row_id INTEGER NOT NULL REFERENCES orders(id),
  PRIMARY KEY (export_id, order_row_id)
);
`

/** Open (and create if needed) the SQLite file with the app schema. */
export function openDb(file: string): DatabaseSync {
  mkdirSync(path.dirname(file), { recursive: true })
  const conn = new DatabaseSync(file)
  conn.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;")
  conn.exec(SCHEMA)
  addMissingColumns(conn, "orders", {
    store: "TEXT", title: "TEXT", transaction_id: "TEXT", ship_service: "TEXT", sheet_row: "INTEGER", sheet_status: "TEXT",
    mango_status: "TEXT", mango_checked_at: "TEXT", mango_note: "TEXT",
    review_ok: "INTEGER NOT NULL DEFAULT 0", note: "TEXT", color_manual: "TEXT", sheet_color: "TEXT", buyer_note: "TEXT",
  })
  addMissingColumns(conn, "sheet_sources", { start_row: "INTEGER", item_tab: "TEXT" })
  addMissingColumns(conn, "designs", { color: "TEXT", note: "TEXT", design_date: "TEXT" })
  return conn
}

// CREATE TABLE IF NOT EXISTS leaves older databases as they were; add columns added since.
function addMissingColumns(conn: DatabaseSync, table: string, cols: Record<string, string>) {
  const have = new Set((conn.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name))
  for (const [name, type] of Object.entries(cols)) {
    if (!have.has(name)) conn.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`)
  }
}

// One local SQLite file. Holds customer data: /data is git-ignored.
export const DB_PATH = process.env.DB_PATH ?? path.join(process.cwd(), "data", "app.db")
