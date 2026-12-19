import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  COUNTRY_REGISTRY,
  MAX_TRACKED_RANK,
} from '../../src/data/countryRegistry';
import { collectCountryEquipment, type WikiEquipmentRow } from './wikipedia';
import { fetchWorldBankStats, type WorldBankStats } from './worldbank';
import { collectRssItems, type RadarNewsItem } from './rss';
import { equipmentIdFromName } from './normalize';
import {
  GeneratedCountrySchema,
  ManifestSchema,
  RadarFileSchema,
  type GeneratedEquipment,
  type GeneratedInventory,
} from './schema';

const args = process.argv.slice(2);
const limitArg = args.find((arg) => arg.startsWith('--limit='));
const LIMIT = limitArg
  ? Math.min(Number(limitArg.split('=')[1]) || 1, COUNTRY_REGISTRY.length)
  : COUNTRY_REGISTRY.length;
const DRY_RUN = args.includes('--dry');
const OUT_DIR = path.resolve('public/data');
const generatedAt = new Date().toISOString();

async function main() {
  const countries = COUNTRY_REGISTRY.slice(0, LIMIT);
  console.log(
    `AEGIS data pipeline: ${countries.length}/${COUNTRY_REGISTRY.length} countries${
      DRY_RUN ? ' (dry run)' : ''
    }`
  );

  // 1) Budget & personnel (one batched set of World Bank calls)
  console.log('→ World Bank budget/personnel...');
  let worldBank: Record<string, WorldBankStats> = {};
  try {
    worldBank = await fetchWorldBankStats(countries.map((c) => c.iso2));
    const withBudget = Object.values(worldBank).filter((s) => s.budgetHistory.length).length;
    console.log(`  ${withBudget}/${countries.length} countries returned budget history`);
  } catch (error) {
    console.warn('  World Bank failed:', (error as Error).message);
  }

  // 2) Equipment from Wikipedia (sequential, polite)
  console.log('→ Wikipedia equipment...');
  const rowsByCountry: Record<string, WikiEquipmentRow[]> = {};
  for (const [index, country] of countries.entries()) {
    try {
      rowsByCountry[country.id] = await collectCountryEquipment(
        country.id,
        country.name
      );
    } catch (error) {
      rowsByCountry[country.id] = [];
      console.warn(`  ${country.name} failed: ${(error as Error).message}`);
    }
    console.log(
      `  [${index + 1}/${countries.length}] ${country.name}: ${
        rowsByCountry[country.id].length
      } rows`
    );
  }

  // 3) Normalize equipment into one shared catalog + per-country inventory
  const equipmentCatalog = new Map<string, GeneratedEquipment>();
  const inventoryByCountry: Record<string, GeneratedInventory[]> = {};

  for (const country of countries) {
    const inventory = new Map<string, GeneratedInventory>();
    for (const row of rowsByCountry[country.id] ?? []) {
      const equipmentId = equipmentIdFromName(row.name);
      if (!equipmentCatalog.has(equipmentId)) {
        equipmentCatalog.set(equipmentId, {
          id: equipmentId,
          name: row.name,
          role: row.role,
          branch: row.branch,
          manufacturer: row.origin,
          originCountry: row.origin,
          imageUrl: row.imageUrl ?? null,
          sourcePage: row.page,
        });
      }
      const key = `${equipmentId}:${row.branch}`;
      if (!inventory.has(key)) {
        inventory.set(key, {
          equipmentId,
          branch: row.branch,
          quantity: row.quantity,
          status: /order|planned|future/i.test(row.quantity)
            ? 'On Order'
            : 'Active',
          note: `Synced from Wikipedia (${row.page}).`,
        });
      }
    }
    inventoryByCountry[country.id] = [...inventory.values()];
  }

  // 4) News from RSS, merged with what we already had
  console.log('→ RSS news...');
  let freshNews: RadarNewsItem[] = [];
  try {
    freshNews = await collectRssItems();
    console.log(`  ${freshNews.length} new matched items`);
  } catch (error) {
    console.warn('  RSS failed:', (error as Error).message);
  }

  const radarPath = path.join(OUT_DIR, 'radar.json');
  let existingNews: RadarNewsItem[] = [];
  try {
    existingNews = RadarFileSchema.parse(
      JSON.parse(await readFile(radarPath, 'utf8'))
    ).items as RadarNewsItem[];
  } catch {
    // First run: no previous radar file.
  }

  const mergedNews = [...freshNews, ...existingNews]
    .filter((item, index, all) => all.findIndex((x) => x.id === item.id) === index)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 250);

  // 5) Build & validate country files
  const countryFiles = countries.map((country) => {
    const stats = worldBank[country.iso2] ?? {
      budgetHistory: [],
      latestBudgetUsd: null,
      gdpShare: null,
      personnel: null,
    };
    const history = stats.budgetHistory;
    const latest = history.at(-1);
    const previous = history.at(-2);
    const trend =
      latest && previous && previous.amountBillions > 0
        ? `${latest.amountBillions >= previous.amountBillions ? '+' : ''}${(
            ((latest.amountBillions - previous.amountBillions) /
              previous.amountBillions) *
            100
          ).toFixed(1)}% YoY`
        : 'Pending';

    return GeneratedCountrySchema.parse({
      id: country.id,
      name: country.name,
      iso2: country.iso2,
      region: country.region,
      globalRank: country.gfpRank,
      gfpRankSource: 'Global Firepower 2026' as const,
      activePersonnel: stats.personnel
        ? Math.round(stats.personnel).toLocaleString('en-US')
        : 'Pending',
      activePersonnelNum: stats.personnel ? Math.round(stats.personnel) : 0,
      economy: {
        defenseBudget: latest ? `$${latest.amountBillions.toFixed(1)}B` : 'Pending',
        budgetNumericBillions: latest?.amountBillions ?? 0,
        gdpShare: stats.gdpShare
          ? `${stats.gdpShare.toFixed(1)}% of GDP`
          : 'Pending',
        budgetTrend: trend,
        economicHealth: 'Stable' as const,
        summary: latest
          ? `World Bank/SIPRI military expenditure for ${latest.year}: $${latest.amountBillions.toFixed(
              1
            )}B${stats.gdpShare ? ` (${stats.gdpShare.toFixed(1)}% of GDP)` : ''}.`
          : 'Budget data pending from the World Bank.',
      },
      budgetHistory: history,
      inventory: inventoryByCountry[country.id] ?? [],
      dataStatus: 'generated' as const,
      generatedAt,
      sources: {
        budget: 'World Bank (SIPRI military expenditure indicators)',
        equipment: [
          ...new Set((rowsByCountry[country.id] ?? []).map((row) => row.page)),
        ],
      },
    });
  });

  console.log(
    `Summary: ${countryFiles.length} country files · ${equipmentCatalog.size} equipment · ${mergedNews.length} radar items`
  );

  if (DRY_RUN) {
    console.log('Dry run: nothing written.');
    return;
  }

  // 6) Write JSON
  await mkdir(path.join(OUT_DIR, 'countries'), { recursive: true });
  for (const file of countryFiles) {
    await writeFile(
      path.join(OUT_DIR, 'countries', `${file.id}.json`),
      JSON.stringify(file, null, 2)
    );
  }
  await writeFile(
    path.join(OUT_DIR, 'equipment.json'),
    JSON.stringify({ generatedAt, equipment: [...equipmentCatalog.values()] }, null, 2)
  );
  await writeFile(
    radarPath,
    JSON.stringify({ generatedAt, items: mergedNews }, null, 2)
  );
  const manifest = ManifestSchema.parse({
    generatedAt,
    rankSource: 'Global Firepower 2026' as const,
    maxTrackedRank: MAX_TRACKED_RANK,
    counts: {
      countries: countryFiles.length,
      equipment: equipmentCatalog.size,
      radarItems: mergedNews.length,
    },
    countries: countries.map((country) => ({
      id: country.id,
      iso2: country.iso2,
      name: country.name,
      region: country.region,
      gfpRank: country.gfpRank,
      pinned: Boolean(country.pinned),
      file: `countries/${country.id}.json`,
    })),
  });
  await writeFile(
    path.join(OUT_DIR, 'manifest.json'),
    JSON.stringify(manifest, null, 2)
  );
  console.log(`Wrote ${OUT_DIR}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
