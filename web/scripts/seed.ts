// Load fake sample data into an empty local database: `npm run seed`.
import { DB_PATH, openDb } from "../src/lib/schema.ts"
import { skuKeyFromLabel } from "../src/lib/match.ts"
import { sampleDesigns, sampleOrders, sampleSkuLabels, sampleSources } from "../src/lib/mock.ts"

const conn = openDb(DB_PATH)
const { n } = conn.prepare("SELECT COUNT(*) AS n FROM orders").get() as { n: number }
if (n > 0) {
  console.error(`Database ${DB_PATH} already has ${n} orders. Not seeding over real data.`)
  process.exit(1)
}

conn.exec("BEGIN")
const sourceIds = sampleSources.map(
  (s) =>
    Number(conn.prepare("INSERT INTO sheet_sources (name, spreadsheet_id) VALUES (?, ?)").run(s.name, s.spreadsheet_id).lastInsertRowid),
)
const addOrder = conn.prepare(
  `INSERT INTO orders (source_id, order_id, item_number, order_date, first_name, last_name, address1, city, state, zip, country,
    style, color, size, quantity, production_config, status, tracking)
   VALUES (?, ?, ?, ?, ?, ?, '1 Example St', 'Sample City', 'CA', '90000', 'US', ?, ?, ?, ?, ?, ?, ?)`,
)
for (const o of sampleOrders) {
  addOrder.run(sourceIds[o.store], o.order_id, o.item_number, o.order_date, o.first_name, o.last_name,
    o.style, o.color, o.size, o.quantity, o.production_config, o.status, o.tracking)
}
const addDesign = conn.prepare(
  "INSERT INTO designs (item_number, title, front_url, back_url, mockup_front_url, mockup_back_url) VALUES (?, ?, ?, ?, ?, ?)",
)
for (const d of sampleDesigns) addDesign.run(d.item_number, d.title, d.front_url, d.back_url, d.mockup_front_url, d.mockup_back_url)
const addSku = conn.prepare("INSERT INTO sku_map (key, label, sku) VALUES (?, ?, ?)")
for (const [label, sku] of sampleSkuLabels) addSku.run(skuKeyFromLabel(label)!, label, sku)
conn.exec("COMMIT")

console.log(`Seeded ${sampleOrders.length} sample orders into ${DB_PATH}`)
