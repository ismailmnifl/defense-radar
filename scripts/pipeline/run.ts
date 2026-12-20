import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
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
  mergeQuantities,
  verifyEquipmentCategory,
} from './normalize';
import { enrichMissingImages, type ImageCache } from './wikidata';
import { FLAGSHIP_MATCHERS } from './sources';
import {
  GeneratedCountrySchema,
  ManifestSchema,
  RadarFileSchema,
  type GeneratedCountry,
  type GeneratedDeal,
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
  return lastStop > 200 ? cut.slice(0, lastStop + 1) : `${cut.trimEnd()}...`;
}

/** JSON with volatile timestamps removed, for content hashing. */
function stableStringify(value: unknown): string {
  return JSON.stringify(value, (key, nested) =>
    key === 'generatedAt' ? undefined : nested
  );
}

/**
 * Write JSON only when its content changed, ignoring generatedAt: the data
 * sync runs every 6 hours and must not commit files whose only diff is a
 * timestamp.
 */
async function writeJsonIfChanged(
  filePath: string,
  data: unknown,
  compact = false
): Promise<boolean> {
  const next = compact ? JSON.stringify(data) : JSON.stringify(data, null, 2);
  const normalize = (value: string) =>
    value.replace(/\r\n/g, '\n').replace(/"generatedAt":\s*"[^"]*",?\n?/g, '');
  try {
    const current = await readFile(filePath, 'utf8');
    if (normalize(current) === normalize(next)) return false;
  } catch {
    // New file.
  }
  await writeFile(filePath, next);
  return true;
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
  const modernization = clamp(
    Math.round(10 * Math.log2(inventoryCount + 1)),
    10,
    100
  );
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
  const hasInputs =
    inventoryCount > 0 ||
    originCount > 0 ||
    gdpShare !== null ||
    budgetBillions !== null;
  const status = !hasInputs
    ? 'Awaiting Data'
    : score >= 75 && modernization >= 70
      ? 'Accelerating'
      : score >= 70
        ? 'On Track'
        : score >= 50
          ? 'Mixed'
          : 'At Risk';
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

/**
 * Crude economic-burden read from the defense share of GDP: a very high share
 * strains the economy, a low one leaves headroom. Unknown data is neutral.
 */
function assessEconomicHealth(
  gdpShare: number | null
): 'Strong' | 'Stable' | 'Strained' {
  if (gdpShare === null) return 'Stable';
  if (gdpShare >= 5) return 'Strained';
  if (gdpShare >= 3) return 'Stable';
  return 'Strong';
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

/**
 * Keep older pipeline deals alive after their news item rotates out of the
 * 250-item radar window. Incoming deals win over stale copies.
 */
function mergeDeals(
  previous: GeneratedDeal[],
  incoming: GeneratedDeal[]
): GeneratedDeal[] {
  const byId = new Map<string, GeneratedDeal>();
  for (const deal of [...incoming, ...previous]) {
    if (!byId.has(deal.id)) byId.set(deal.id, deal);
  }
  return [...byId.values()].slice(0, 40);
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
      entry.category !== 'Small Arms' &&
      entry.category !== 'Support & Logistics'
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
    statsById = await fetchCountryStats(countries);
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
  // Origin votes per equipment id: the most-cited origin wins instead of
  // whichever country happened to be scraped first.
  const originVotes = new Map<string, Map<string, number>>();

  for (const country of countries) {
    const inventory = new Map<string, GeneratedInventory>();
    for (const row of rowsByCountry[country.id] ?? []) {
      const equipmentId = equipmentIdFromName(row.name);
      const rawCategory = classifyEquipmentCategory(
        row.name,
        row.role,
        row.branch,
        row.section,
        row.page
      );
      // Second pass: verify the category against what the platform obviously is.
      const verification = verifyEquipmentCategory(
        row.name,
        row.role,
        rawCategory
      );
      if (verification) {
        console.warn(
          `  corrected ${row.name}: ${rawCategory} -> ${verification.category} (${verification.reason})`
        );
      }
      const category = verification?.category ?? rawCategory;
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
      if (row.origin && row.origin !== 'Unknown') {
        const votes = originVotes.get(equipmentId) ?? new Map<string, number>();
        votes.set(row.origin, (votes.get(row.origin) ?? 0) + 1);
        originVotes.set(equipmentId, votes);
      }
      const key = `${equipmentId}:${branch}`;
      const existing = inventory.get(key);
      if (existing) {
        // Several rows (e.g. ships of one class) describe the same platform.
        existing.quantity = mergeQuantities(existing.quantity, row.quantity);
        if (/order|planned|future/i.test(row.quantity)) {
          existing.status = 'On Order';
        }
      } else {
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

  // Resolve conflicting origins (same platform cited by several sources).
  for (const [equipmentId, votes] of originVotes) {
    const entry = equipmentCatalog.get(equipmentId);
    if (!entry) continue;
    const ranked = [...votes.entries()].sort((a, b) => b[1] - a[1]);
    const [winner] = ranked[0];
    if (ranked.length > 1) {
      console.warn(
        `  origin conflict for ${entry.name}: ${ranked
          .map(([origin, count]) => `${origin} (${count})`)
          .join(', ')} -> using ${winner}`
      );
    }
    entry.originCountry = winner;
    entry.manufacturer = winner;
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
  const extracts = await fetchArticleExtracts([
    ...new Set(titleByEquipment.values()),
  ]);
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
    .filter(
      (item, index, all) => all.findIndex((x) => x.id === item.id) === index
    )
    // Expire by age as well as by count so old items don't linger forever.
    .filter((item) => {
      const published = Date.parse(item.publishedAt);
      return (
        Number.isNaN(published) ||
        published >= Date.now() - 120 * 24 * 60 * 60 * 1000
      );
    })
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 250);

  // 5) Build & validate country files
  const previousById: Record<string, GeneratedCountry> = {};
  for (const country of countries) {
    try {
      const parsed = GeneratedCountrySchema.safeParse(
        JSON.parse(
          await readFile(
            path.join(OUT_DIR, 'countries', `${country.id}.json`),
            'utf8'
          )
        )
      );
      if (parsed.success) previousById[country.id] = parsed.data;
    } catch {
      // First run for this country.
    }
  }

  const buildCountryFile = (country: (typeof countries)[number]) => {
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

    // Equipment origin mix (catalogued platforms, not arms-transfer values).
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
        defenseBudget: latest
          ? `$${latest.amountBillions.toFixed(1)}B`
          : 'Pending',
        budgetNumericBillions: latest?.amountBillions ?? 0,
        gdpShare: stats.gdpShare
          ? `${stats.gdpShare.toFixed(1)}% of GDP`
          : 'Pending',
        budgetTrend: trend,
        economicHealth: assessEconomicHealth(stats.gdpShare),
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
      deals: mergeDeals(
        previousById[country.id]?.deals ?? [],
        dealsFromRadar(country.id, mergedNews)
      ),
      dataStatus: 'generated' as const,
      generatedAt,
      sources: {
        budget: 'SIPRI via Wikipedia military expenditure lists + World Bank',
        equipment: [
          ...new Set((rowsByCountry[country.id] ?? []).map((row) => row.page)),
        ],
      },
    });
  };

  // One malformed country must not discard a whole run's scraping.
  const countryFiles: GeneratedCountry[] = [];
  const failedCountries: string[] = [];
  for (const country of countries) {
    try {
      countryFiles.push(buildCountryFile(country));
    } catch (error) {
      const previous = previousById[country.id];
      if (previous) countryFiles.push(previous);
      failedCountries.push(country.id);
      console.warn(
        `  ${country.name} failed${
          previous ? ' (kept previous file)' : ' (skipped)'
        }: ${(error as Error).message}`
      );
    }
  }
  if (failedCountries.length > 0) {
    console.log(
      `  ${failedCountries.length} countries kept previous data: ${failedCountries.join(', ')}`
    );
  }

  console.log(
    `Summary: ${countryFiles.length} country files · ${equipmentCatalog.size} equipment · ${mergedNews.length} radar items`
  );

  if (DRY_RUN) {
    console.log('Dry run: nothing written.');
    return;
  }

  // 6) Write JSON (only files whose content actually changed)
  await mkdir(path.join(OUT_DIR, 'countries'), { recursive: true });
  let written = 0;
  for (const file of countryFiles) {
    if (
      await writeJsonIfChanged(
        path.join(OUT_DIR, 'countries', `${file.id}.json`),
        file
      )
    ) {
      written += 1;
    }
  }
  if (
    await writeJsonIfChanged(
      path.join(OUT_DIR, 'equipment.json'),
      { generatedAt, equipment: [...equipmentCatalog.values()] },
      true
    )
  ) {
    written += 1;
  }
  // Slim catalog the frontend loads instead of the full equipment file.
  if (
    await writeJsonIfChanged(
      path.join(OUT_DIR, 'equipment-index.json'),
      {
        generatedAt,
        equipment: [...equipmentCatalog.values()].map((entry) => ({
          id: entry.id,
          name: entry.name,
          role: entry.role,
          branch: entry.branch,
          category: entry.category,
          manufacturer: entry.manufacturer,
          originCountry: entry.originCountry,
          imageUrl: entry.imageUrl,
          sourcePage: entry.sourcePage,
        })),
      },
      true
    )
  ) {
    written += 1;
  }
  if (await writeJsonIfChanged(radarPath, { generatedAt, items: mergedNews })) {
    written += 1;
  }
  const manifest = ManifestSchema.parse({
    schemaVersion: 3,
    generatedAt,
    // Deterministic content hash for cache busting (timestamps excluded).
    contentHash: createHash('sha256')
      .update(
        stableStringify({
          countries: countryFiles,
          equipment: [...equipmentCatalog.values()],
          radar: mergedNews,
        })
      )
      .digest('hex')
      .slice(0, 16),
    rankSource: 'Global Firepower 2026' as const,
    maxTrackedRank: MAX_TRACKED_RANK,
    counts: {
      countries: countryFiles.length,
      equipment: equipmentCatalog.size,
      radarItems: mergedNews.length,
    },
    countries: countries
      .filter((country) => countryFiles.some((file) => file.id === country.id))
      .map((country) => ({
        id: country.id,
        iso2: country.iso2,
        name: country.name,
        region: country.region,
        gfpRank: country.gfpRank,
        pinned: Boolean(country.pinned),
        file: `countries/${country.id}.json`,
      })),
  });
  if (await writeJsonIfChanged(path.join(OUT_DIR, 'manifest.json'), manifest)) {
    written += 1;
  }
  console.log(`Wrote ${OUT_DIR} (${written} files changed)`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
