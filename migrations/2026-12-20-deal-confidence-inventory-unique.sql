-- Apply once to an existing database created before these columns/indexes
-- existed (fresh databases get everything from schema.sql):
--   npx wrangler d1 execute <database> --remote --file migrations/2026-12-20-deal-confidence-inventory-unique.sql

ALTER TABLE procurement_deals ADD COLUMN confidence TEXT;
ALTER TABLE procurement_deals ADD COLUMN source TEXT;

-- Deduplicate inventory rows before enforcing one row per country/equipment/branch.
DELETE FROM country_inventory
WHERE id NOT IN (
  SELECT MIN(id)
  FROM country_inventory
  GROUP BY country_id, equipment_id, branch
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_unique
  ON country_inventory(country_id, equipment_id, branch);
