import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  COUNTRY_REGISTRY,
  MAX_TRACKED_RANK,
} from '../../src/data/countryRegistry';
import { collectCountryEquipment, type WikiEquipmentRow } from './wikipedia';
import { fetchCountryStats, type CountryStats } from './wikiStats';
import { collectRssItems, type RadarNewsItem } from './rss';
import { equipmentIdFromName, classifyEquipmentCategory } from './normalize';
import { enrichMissingImages, type ImageCache } from './wikidata';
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

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Transparent, data-driven baseline assessment. Clearly labeled as
 * algorithmic so it never reads like an analyst verdict.
 */
function assessRightTrack(
  inventoryCount: number,
  originCount: number,
  gdpShare: number | null,
  budgetBillions: number | null
) {
  const modernization = clamp(Math.round(10 * Math.log2(inventoryCount + 1)), 10, 100);
  const supplyResilience = clamp(20 + originCount * 6, 20, 90);
  const sustainability =
    gdpShare === null
      ? 45
      : clamp(Math.round(90 - Math.max(0, gdpShare - 2) * 12), 25, 85);
  const forceBalance = clamp(
    Math.round(25 + Math.min(35, inventoryCount / 15) + originCount * 2),
    20,
    90
  );
  const score = Math.round(
    (modernization + supplyResilience + sustainability + forceBalance) / 4
  );
  const status = score >= 70 ? 'On Track' : score >= 50 ? 'Mixed' : 'At Risk';
  const analysis = `Algorithmic baseline from open-source data: ${inventoryCount} catalogued systems from ${originCount} supplier nation${
    originCount === 1 ? '' : 's'
  }, defence spending ${
    gdpShare ? `${gdpShare.toFixed(1)}% of GDP` : 'unreported'
  }${
    budgetBillions ? ` (~$${budgetBillions.toFixed(1)}B)` : ''
  }. This is a computed indicator, not an analyst assessment.`;
  return {
    score,
    status,
    modernization,
    forceBalance,
    supplyResilience,
    sustainability,
    analysis,
  };
}

/** Turn matched news into deal-pipeline entries for generated countries. */
function dealsFromRadar(countryId: string, items: RadarNewsItem[]) {
  return items
    .filter(
      (item) =>
        item.countryId === countryId &&
        item.category !== 'Movement' &&
        item.category !== 'Economy'
    )
    .slice(0, 12)
    .map((item) => ({
      id: `news-${item.id}`,
      title: item.title,
      supplier: item.company ?? item.source,
      stage:
        item.category === 'Rumor'
          ? ('In Talks' as const)
          : /(contract|signed|award|order|purchase|approv)/i.test(item.title)
          ? ('Signed' as const)
          : ('In Talks' as const),
      value: 'Undisclosed',
      branch: /air|jet|aircraft|helicopter|drone|uav/i.test(item.title)
        ? ('Air Force' as const)
        : /navy|ship|frigate|submarine|vessel/i.test(item.title)
        ? ('Navy' as const)
        : ('Ground Troops' as const),
      date: item.publishedAt.slice(0, 10),
      summary: item.summary || item.title,
      confidence: item.confidence,
      source: item.source,
    }));
}

async function main() {
  const countries = COUNTRY_REGISTRY.slice(0, LIMIT);
  console.log(
    `AEGIS data pipeline: ${countries.length}/${COUNTRY_REGISTRY.length} countries${
      DRY_RUN ? ' (dry run)' : ''
    }`
  );

  // 1) Budget & personnel (SIPRI figures via Wikipedia lists)
  console.log('→ Budget/personnel (SIPRI via Wikipedia)...');
  let statsById: Record<string, CountryStats> = {};
  try {
    statsById = await fetchCountryStats();
    const withBudget = countries.filter(
      (c) => statsById[c.id]?.latestBudgetBillions
    ).length;
    const withPersonnel = countries.filter(
      (c) => statsById[c.id]?.personnel
    ).length;
    console.log(
      `  budget: ${withBudget}/${countries.length} · personnel: ${withPersonnel}/${countries.length}`
    );
  } catch (error) {
    console.warn('  Budget source failed:', (error as Error).message);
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
          category: classifyEquipmentCategory(row.name, row.role, row.branch),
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

  // 3b) Enrich missing images from Wikidata/Commons (cached across runs)
  console.log('→ Wikidata/Commons image enrichment...');
  const cacheDir = path.resolve('scripts/pipeline/cache');
  const cachePath = path.join(cacheDir, 'wikidata-images.json');
  let imageCache: ImageCache = {};
  try {
    imageCache = JSON.parse(await readFile(cachePath, 'utf8')) as ImageCache;
  } catch {
    // First run: empty cache.
  }
  const imageLimitArg = args.find((arg) => arg.startsWith('--image-limit='));
  const imageLimit = imageLimitArg
    ? Number(imageLimitArg.split('=')[1]) || 0
    : 150;
  const { images, cache } = await enrichMissingImages(
    [...equipmentCatalog.values()].map((entry) => ({
      id: entry.id,
      name: entry.name,
      imageUrl: entry.imageUrl,
    })),
    imageCache,
    imageLimit
  );
  let enrichedCount = 0;
  for (const entry of equipmentCatalog.values()) {
    if (!entry.imageUrl && images[entry.id]) {
      entry.imageUrl = images[entry.id];
      enrichedCount++;
    }
  }
  console.log(
    `  ${enrichedCount} images added (${Object.keys(cache).length} cached lookups)`
  );
  if (!DRY_RUN) {
    await mkdir(cacheDir, { recursive: true });
    await writeFile(cachePath, JSON.stringify(cache, null, 2));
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
    const stats = statsById[country.id] ?? {
      budgetHistory: [],
      latestBudgetBillions: null,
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

    const inventory = inventoryByCountry[country.id] ?? [];

    // Supplier dependency from the origin countries of fielded equipment.
    const originCounts: Record<string, number> = {};
    for (const entry of inventory) {
      const origin =
        equipmentCatalog.get(entry.equipmentId)?.originCountry ?? 'Unknown';
      if (origin && origin !== 'Unknown') {
        originCounts[origin] = (originCounts[origin] ?? 0) + 1;
      }
    }
    const originTotal = Object.values(originCounts).reduce((a, b) => a + b, 0);
    const suppliers = Object.entries(originCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, count]) => ({
        country: name,
        share: Math.round((count / originTotal) * 100),
      }));
    const coveredShare = suppliers.reduce((sum, s) => sum + s.share, 0);
    if (Object.keys(originCounts).length > suppliers.length && coveredShare < 100) {
      suppliers.push({ country: 'Other suppliers', share: 100 - coveredShare });
    }

    const heroImageUrl =
      inventory
        .map((entry) => equipmentCatalog.get(entry.equipmentId)?.imageUrl)
        .find((url): url is string => Boolean(url)) ?? '';

    return GeneratedCountrySchema.parse({
      id: country.id,
      name: country.name,
      iso2: country.iso2,
      region: country.region,
      globalRank: country.gfpRank,
      gfpRankSource: 'Global Firepower 2026' as const,
      heroImageUrl,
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
          ? `SIPRI military expenditure for ${latest.year}: $${latest.amountBillions.toFixed(
              1
            )}B${stats.gdpShare ? ` (${stats.gdpShare.toFixed(1)}% of GDP)` : ''}.`
          : 'Budget data pending from SIPRI-based sources.',
      },
      budgetHistory: history,
      inventory,
      suppliers,
      rightTrack: assessRightTrack(
        inventory.length,
        Object.keys(originCounts).length,
        stats.gdpShare,
        latest?.amountBillions ?? null
      ),
      deals: dealsFromRadar(country.id, mergedNews),
      dataStatus: 'generated' as const,
      generatedAt,
      sources: {
        budget: 'SIPRI via Wikipedia military expenditure lists',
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
