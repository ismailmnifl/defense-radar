import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  COUNTRY_REGISTRY,
  MAX_TRACKED_RANK,
} from '../../src/data/countryRegistry';
import {
  collectCountryEquipment,
  fetchArticleExtracts,
  fetchPageImages,
  type WikiEquipmentRow,
} from './wikipedia';
import { fetchCountryStats, type CountryStats } from './wikiStats';
import { collectRssItems, type RadarNewsItem } from './rss';
import {
  equipmentIdFromName,
  classifyEquipmentCategory,
  branchForCategory,
} from './normalize';
import { enrichMissingImages, type ImageCache } from './wikidata';
import { FLAGSHIP_MATCHERS } from './sources';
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

/** Cut an extract at the last full sentence under the limit. */
function truncateAtSentence(text: string, maxLength: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  const cut = clean.slice(0, maxLength);
  const lastStop = Math.max(
    cut.lastIndexOf('. '),
    cut.lastIndexOf('! '),
    cut.lastIndexOf('? ')
  );
  return lastStop > 200
    ? cut.slice(0, lastStop + 1)
    : `${cut.trimEnd()}...`;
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

import { CATEGORY_PRIORITY } from '../../src/lib/categories';
import { percentShares } from '../../src/lib/shares';

function pickHeroImage(
  countryId: string,
  inventory: GeneratedInventory[],
  catalog: Map<string, GeneratedEquipment>
): string {
  const allCandidates = inventory
    .map((entry) => catalog.get(entry.equipmentId))
    .filter((entry): entry is GeneratedEquipment => Boolean(entry?.imageUrl));
  if (allCandidates.length === 0) return '';

  // Never use a rifle/pistol/truck as the country's hero banner if any
  // combat platform (aircraft, warship, tank, air defense, etc.) has an image.
  const combatCandidates = allCandidates.filter(
    (entry) =>
      entry.category !== 'Small Arms' && entry.category !== 'Support & Logistics'
  );
  const candidates =
    combatCandidates.length > 0 ? combatCandidates : allCandidates;

  const flagship = FLAGSHIP_MATCHERS[countryId];
  if (flagship) {
    for (const pattern of flagship) {
      const match = candidates.find((entry) => pattern.test(entry.name));
      if (match?.imageUrl) return match.imageUrl;
    }
  }

  const best = candidates
    .map((entry) => ({
      entry,
      score:
        (CATEGORY_PRIORITY[entry.category] ?? 30) +
        (/(f-35|f-22|su-57|j-20|rafale|typhoon|f-15|f-16|gripen|carrier|destroyer|frigate|submarine|abrams|leopard|\bk2\b|t-90|s-400|patriot|himars)/i.test(
          entry.name
        )
          ? 30
          : 0),
    }))
    .sort((a, b) => b.score - a.score);
  return best[0]?.entry.imageUrl ?? candidates[0].imageUrl ?? '';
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
      const category = classifyEquipmentCategory(
        row.name,
        row.role,
        row.branch,
        row.section
      );
      const branch = branchForCategory(category) ?? row.branch;

      if (!equipmentCatalog.has(equipmentId)) {
        equipmentCatalog.set(equipmentId, {
          id: equipmentId,
          name: row.name,
          role: row.role,
          branch,
          category,
          manufacturer: row.origin,
          originCountry: row.origin,
          imageUrl: row.imageUrl ?? null,
          sourcePage: row.page,
        });
      }
      const key = `${equipmentId}:${branch}`;
      if (!inventory.has(key)) {
        inventory.set(key, {
          equipmentId,
          branch,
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

  // 3b) Article descriptions (batched Wikipedia extracts)
  console.log('→ Wikipedia article descriptions...');
  const titleByEquipment = new Map<string, string>();
  for (const country of countries) {
    for (const row of rowsByCountry[country.id] ?? []) {
      const title = row.wikiTitle ?? row.name;
      const equipmentId = equipmentIdFromName(row.name);
      if (!titleByEquipment.has(equipmentId)) {
        titleByEquipment.set(equipmentId, title);
      }
    }
  }
  const extracts = await fetchArticleExtracts([...new Set(titleByEquipment.values())]);
  let describedCount = 0;
  for (const entry of equipmentCatalog.values()) {
    const title = titleByEquipment.get(entry.id);
    const extract = title ? extracts.get(title) : undefined;
    if (extract) {
      entry.description = truncateAtSentence(extract, 700);
      describedCount++;
    }
  }
  console.log(`  ${describedCount}/${equipmentCatalog.size} descriptions`);

  // 3c) Enrich missing images from Wikipedia pageimages (batched 50/req),
  // then Wikidata/Commons (cached across runs)
  console.log('→ Wikipedia pageimages...');
  const missingImageTitles = new Map<string, string>();
  for (const entry of equipmentCatalog.values()) {
    if (!entry.imageUrl) {
      missingImageTitles.set(
        entry.id,
        titleByEquipment.get(entry.id) ?? entry.name
      );
    }
  }
  const pageImages = await fetchPageImages([
    ...new Set(missingImageTitles.values()),
  ]);
  let pageImageCount = 0;
  for (const entry of equipmentCatalog.values()) {
    if (!entry.imageUrl) {
      const title = missingImageTitles.get(entry.id);
      const src = title ? pageImages.get(title) : undefined;
      if (src) {
        entry.imageUrl = src;
        pageImageCount++;
      }
    }
  }
  console.log(`  ${pageImageCount} images added via pageimages`);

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
    : 300;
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
  const previousById: Record<string, { inventory?: GeneratedInventory[]; heroImageUrl?: string }> = {};
  for (const country of countries) {
    try {
      previousById[country.id] = JSON.parse(
        await readFile(
          path.join(OUT_DIR, 'countries', `${country.id}.json`),
          'utf8'
        )
      );
    } catch {
      // First run for this country.
    }
  }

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

    const scrapedInventory = inventoryByCountry[country.id] ?? [];
    // A failed scrape must not erase a country: fall back to the last good run.
    const inventory =
      scrapedInventory.length === 0 &&
      (previousById[country.id]?.inventory?.length ?? 0) > 0
        ? (previousById[country.id].inventory as GeneratedInventory[])
        : scrapedInventory;

    // Supplier dependency from the origin countries of fielded equipment.
    const originCounts: Record<string, number> = {};
    for (const entry of inventory) {
      const origin =
        equipmentCatalog.get(entry.equipmentId)?.originCountry ?? 'Unknown';
      if (origin && origin !== 'Unknown') {
        originCounts[origin] = (originCounts[origin] ?? 0) + 1;
      }
    }
    // Integer shares that always sum to 100 (largest remainder), with the
    // long tail folded into "Other suppliers".
    const originEntries = Object.entries(originCounts).sort(
      ([, a], [, b]) => b - a
    );
    const topOrigins = originEntries.slice(0, 4);
    const otherCount = originEntries
      .slice(4)
      .reduce((sum, [, count]) => sum + count, 0);
    const supplierBuckets: [string, number][] =
      otherCount > 0
        ? [...topOrigins, ['Other suppliers', otherCount]]
        : topOrigins;
    const supplierShares = percentShares(
      supplierBuckets.map(([, count]) => count)
    );
    const suppliers = supplierBuckets.map(([name], index) => ({
      country: name,
      share: supplierShares[index],
    }));

    const heroImageUrl =
      pickHeroImage(country.id, inventory, equipmentCatalog) ||
      previousById[country.id]?.heroImageUrl ||
      '';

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
