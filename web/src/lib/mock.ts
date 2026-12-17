// Fake sample data for `npm run seed`, until real orders come from Google Sheets.
// Never put real customer data here.

export const sampleSources = [
  { name: "Store A", spreadsheet_id: "EXAMPLE_A" },
  { name: "Store B", spreadsheet_id: "EXAMPLE_B" },
  { name: "Store C", spreadsheet_id: "EXAMPLE_C" },
]

// store = index into sampleSources
export const sampleOrders = [
  { store: 0, order_id: "11-00001-00001", item_number: "100000000001", order_date: "2026-12-15", first_name: "Khách", last_name: "Mẫu 1", style: "Unisex T-Shirt", color: "Black", size: "L", quantity: 1, production_config: "large", status: "new", tracking: null },
  { store: 0, order_id: "11-00001-00002", item_number: "100000000002", order_date: "2026-12-15", first_name: "Khách", last_name: "Mẫu 2", style: "Unisex T-Shirt", color: "WHITE", size: "XXXL", quantity: 1, production_config: "", status: "new", tracking: null },
  { store: 1, order_id: "11-00001-00003", item_number: "100000000003", order_date: "2026-12-15", first_name: "Khách", last_name: "Mẫu 3", style: "Hoodie", color: "Ash", size: "M", quantity: 2, production_config: "", status: "new", tracking: null },
  { store: 1, order_id: "11-00001-00004", item_number: "100000000002", order_date: "2026-12-14", first_name: "Khách", last_name: "Mẫu 4", style: "Unisex T-Shirt", color: "Forest Green", size: "XL", quantity: 1, production_config: "", status: "new", tracking: null },
  { store: 0, order_id: "11-00001-00005", item_number: "100000000001", order_date: "2026-12-14", first_name: "Khách", last_name: "Mẫu 5", style: "Unisex T-Shirt", color: "Charcoal", size: "S", quantity: 1, production_config: "large", status: "exported", tracking: null },
  { store: 2, order_id: "11-00001-00006", item_number: "100000000005", order_date: "2026-12-13", first_name: "Khách", last_name: "Mẫu 6", style: "Unisex T-Shirt", color: "Black", size: "M", quantity: 1, production_config: "", status: "tracking", tracking: "9400100000000000000001" },
  { store: 2, order_id: "11-00001-00007", item_number: "100000000005", order_date: "2026-12-12", first_name: "Khách", last_name: "Mẫu 7", style: "Unisex T-Shirt", color: "Black", size: "L", quantity: 1, production_config: "", status: "synced", tracking: "9400100000000000000002" },
  { store: 0, order_id: "11-00001-00008", item_number: "100000000001", order_date: "2026-12-16", first_name: "Khách", last_name: "Mẫu 8", style: "Unisex T-Shirt", color: "black", size: "2xl", quantity: 1, production_config: "", status: "new", tracking: null },
]

export const sampleDesigns = [
  { item_number: "100000000001", title: "Mẫu áo 1", front_url: "https://drive.google.com/file/d/EXAMPLE1/view", back_url: null, mockup_front_url: "https://drive.google.com/file/d/EXAMPLE1M/view", mockup_back_url: null },
  { item_number: "100000000002", title: "Mẫu áo 2", front_url: "https://drive.google.com/file/d/EXAMPLE2/view", back_url: "https://drive.google.com/file/d/EXAMPLE2B/view", mockup_front_url: null, mockup_back_url: null },
  { item_number: "100000000005", title: "Mẫu áo 5", front_url: "https://drive.google.com/file/d/EXAMPLE5/view", back_url: null, mockup_front_url: null, mockup_back_url: null },
]

// Labels written like the SizeTT tab
export const sampleSkuLabels = [
  ["Black S", "5000BK0000S"],
  ["Black M", "5000BK0000M"],
  ["Black L", "5000BK0000L"],
  ["Black XL", "5000BK000XL"],
  ["Black 2XL", "5000BK002XL"],
  ["White 3XL", "5000WE003XL"],
  ["Charcoal S", "5000CL0000S"],
  ["Ash M", "18000AH0000M"],
] as const
