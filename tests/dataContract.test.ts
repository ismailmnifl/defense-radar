import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { COUNTRY_REGISTRY } from '../src/data/countryRegistry';
import {
  CountryFileSchema,
  EquipmentIndexFileSchema,
  ManifestFileSchema,
  RadarFileSchema,
} from '../src/data/schemas';

const OUT_DIR = path.resolve('public/data');
const readJson = (filePath: string) =>
  JSON.parse(readFileSync(filePath, 'utf8'));

const manifest = ManifestFileSchema.parse(
  readJson(path.join(OUT_DIR, 'manifest.json'))
);
const countryEntries = (manifest.countries ?? []).map((entry) => ({
  entry,
  country: CountryFileSchema.parse(readJson(path.join(OUT_DIR, entry.file))),
}));

describe('generated data contracts', () => {
  it('publishes a manifest with every country file valid', () => {
    expect(countryEntries.length).toBe(COUNTRY_REGISTRY.length);
    const ranks = new Set<number>();
    for (const { country } of countryEntries) {
      const registry = COUNTRY_REGISTRY.find((c) => c.id === country.id);
      expect(registry, `registry entry for ${country.id}`).toBeTruthy();
      if (!registry) continue;
      // Unique GFP ranks across the dataset.
      expect(ranks.has(registry.gfpRank)).toBe(false);
      ranks.add(registry.gfpRank);
    }
  });

  it('keeps every inventory id in the equipment index', () => {
    const index = EquipmentIndexFileSchema.parse(
      readJson(path.join(OUT_DIR, 'equipment-index.json'))
    );
    const equipmentIds = new Set(index.equipment.map((entry) => entry.id));
    for (const { country } of countryEntries) {
      for (const item of country.inventory) {
        expect(
          equipmentIds.has(item.equipmentId),
          `${country.id}: ${item.equipmentId}`
        ).toBe(true);
      }
    }
  });

  it('keeps supplier shares within 100%', () => {
    for (const { country } of countryEntries) {
      if (country.suppliers.length === 0) continue;
      const total = country.suppliers.reduce(
        (sum, supplier) => sum + supplier.share,
        0
      );
      expect(total, `${country.id} suppliers`).toBeLessThanOrEqual(100);
    }
  });

  it('validates the radar feed', () => {
    const radar = RadarFileSchema.parse(
      readJson(path.join(OUT_DIR, 'radar.json'))
    );
    expect(radar.items.length).toBeGreaterThan(0);
  });

  it('ships a flag asset for every tracked country', () => {
    for (const country of COUNTRY_REGISTRY) {
      expect(
        existsSync(path.resolve('public/flags', `${country.iso2}.svg`)),
        country.iso2
      ).toBe(true);
    }
  });
});
