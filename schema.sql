CREATE TABLE IF NOT EXISTS countries (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  flag TEXT NOT NULL,
  region TEXT NOT NULL,
  global_rank INTEGER NOT NULL,
  power_trend TEXT NOT NULL,
  map_coords_json TEXT NOT NULL,
  hero_image_url TEXT NOT NULL,
  active_personnel TEXT NOT NULL,
  active_personnel_num INTEGER NOT NULL,
  economy_json TEXT NOT NULL,
  budget_history_json TEXT NOT NULL,
  suppliers_json TEXT NOT NULL,
  right_track_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS equipment (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  branch TEXT NOT NULL,
  manufacturer TEXT NOT NULL,
  origin_country TEXT NOT NULL,
  unit_cost TEXT NOT NULL,
  image_url TEXT NOT NULL,
  verdict TEXT NOT NULL,
  ratings_json TEXT NOT NULL,
  summary TEXT NOT NULL,
  strengths_json TEXT NOT NULL,
  weaknesses_json TEXT NOT NULL,
  specs_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS country_inventory (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  country_id TEXT NOT NULL,
  equipment_id TEXT NOT NULL,
  branch TEXT NOT NULL,
  quantity TEXT NOT NULL,
  status TEXT NOT NULL,
  note TEXT,
  FOREIGN KEY (country_id) REFERENCES countries(id) ON DELETE CASCADE,
  FOREIGN KEY (equipment_id) REFERENCES equipment(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS procurement_deals (
  id TEXT PRIMARY KEY,
  country_id TEXT NOT NULL,
  title TEXT NOT NULL,
  supplier TEXT NOT NULL,
  stage TEXT NOT NULL,
  value TEXT NOT NULL,
  branch TEXT NOT NULL,
  date TEXT NOT NULL,
  summary TEXT NOT NULL,
  confidence TEXT,
  source TEXT,
  FOREIGN KEY (country_id) REFERENCES countries(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS radar_items (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  country_id TEXT NOT NULL,
  country_name TEXT NOT NULL,
  country_flag TEXT NOT NULL,
  company TEXT,
  source TEXT NOT NULL,
  source_tier TEXT NOT NULL,
  published_at TEXT NOT NULL,
  timestamp_label TEXT NOT NULL,
  confidence TEXT NOT NULL,
  impact TEXT NOT NULL,
  summary TEXT NOT NULL,
  image_url TEXT,
  link TEXT
);

CREATE INDEX IF NOT EXISTS idx_radar_published ON radar_items(published_at DESC);
CREATE INDEX IF NOT EXISTS idx_inventory_country ON country_inventory(country_id);
CREATE INDEX IF NOT EXISTS idx_deals_country ON procurement_deals(country_id);
-- One inventory row per (country, equipment, branch): makes re-seeding and the
-- arsenal sync idempotent. Existing databases: see migrations/.
CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_unique
  ON country_inventory(country_id, equipment_id, branch);