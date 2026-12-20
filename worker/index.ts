import { Hono, type Context } from 'hono';
import { COUNTRIES, EQUIPMENT, RADAR_ITEMS } from '../src/data/mockData';
import { COUNTRY_REGISTRY, flagEmoji } from '../src/data/countryRegistry';
import {
  COUNTRY_MATCH_ALIASES,
  DEFENSE_COMPANIES,
  RSS_FEEDS,
  WIKI_PAGE_OVERRIDES,
} from '../scripts/pipeline/sources';
import { SECURITY_HEADERS } from '../src/lib/security';
import type {
  CountryDossier,
  Equipment,
  MilitaryBranch,
  RadarCategory,
  RadarItem,
} from '../src/types/defense';

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ success: boolean }>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<unknown[]>;
}

interface Fetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

type Bindings = {
  DB?: D1Database;
  /** Only present when this worker is deployed together with the static app. */
  ASSETS?: Fetcher;
  /** Bearer token required by the sync endpoints outside localhost. */
  SYNC_TOKEN?: string;
  /** Optional Cloudflare rate-limiting binding (see wrangler.api.jsonc). */
  API_RATE_LIMITER?: {
    limit(input: { key: string }): Promise<{ success: boolean }>;
  };
};

const app = new Hono<{ Bindings: Bindings }>();

function getDb(env: Bindings): D1Database {
  const db = env.DB;
  if (!db) throw new Error('D1 database binding not found');
  return db;
}

/**
 * The sync endpoints trigger RSS/Wikipedia scraping, so they are admin-only.
 * Local `wrangler dev` stays open; production requires the SYNC_TOKEN secret.
 */
function canTriggerSync(request: Request, env: Bindings): boolean {
  const hostname = new URL(request.url).hostname;
  if (hostname === 'localhost' || hostname === '127.0.0.1') return true;
  const expected = env.SYNC_TOKEN;
  if (!expected) return false;
  const token = (request.headers.get('authorization') ?? '').replace(
    /^Bearer\s+/i,
    ''
  );
  return token.length > 0 && token === expected;
}

/** Best-effort rate limit when the Cloudflare binding is configured. */
async function isRateLimited(
  c: Context<{ Bindings: Bindings }>
): Promise<boolean> {
  const limiter = c.env.API_RATE_LIMITER;
  if (!limiter) return false;
  const key = c.req.header('cf-connecting-ip') ?? 'anonymous';
  try {
    const { success } = await limiter.limit({ key });
    return !success;
  } catch {
    return false;
  }
}

async function runBatched(db: D1Database, statements: D1PreparedStatement[]) {
  const chunkSize = 45;
  for (let i = 0; i < statements.length; i += chunkSize) {
    await db.batch(statements.slice(i, i + chunkSize));
  }
}

function stripHtml(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/\[[0-9]+\]/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(xml: string, tag: string): string {
  const match = xml.match(
    new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i')
  );
  return match ? stripHtml(match[1]) : '';
}

function extractImage(xml: string): string | undefined {
  const mediaMatch = xml.match(
    /<(?:media:content|enclosure|media:thumbnail)[^>]+url=["']([^"']+)["']/i
  );
  const raw =
    mediaMatch?.[1] ?? xml.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1];
  if (!raw) return undefined;
  // Only https images are usable on the deployed site.
  const upgraded = raw
    .replace(/^http:\/\//i, 'https://')
    .replace(/^\/\//, 'https://');
  return /^https:\/\//i.test(upgraded) ? upgraded : undefined;
}

function classifyCategory(text: string): RadarCategory {
  const lower = text.toLowerCase();
  if (
    /(rumor|talks|weigh|consider|eyeing|potential|reportedly|negotiating)/.test(
      lower
    )
  ) {
    return 'Rumor';
  }
  if (
    /(budget|gdp|spending|economy|export|industry|contract value|billion|funding)/.test(
      lower
    )
  ) {
    return 'Economy';
  }
  if (
    /(deploy|drill|exercise|sail|patrol|intercept|strike|movement|carrier|fleet)/.test(
      lower
    )
  ) {
    return 'Movement';
  }
  return 'Purchase';
}

function formatRelativeTime(dateStr: string): string {
  const parsed = Date.parse(dateStr);
  if (Number.isNaN(parsed)) return 'Today';
  const diffHours = Math.max(1, Math.floor((Date.now() - parsed) / 3600000));
  if (diffHours < 24) return `${diffHours}h ago`;
  const days = Math.floor(diffHours / 24);
  return `${days}d ago`;
}

function slugify(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 42);
}

function normalizeWikiThumb(src: string): string {
  let url = src.startsWith('//') ? `https:${src}` : src;
  url = url.replace(/\/\d+px-/, '/440px-');
  return url;
}

const DEFAULT_BRANCH_IMAGE: Record<MilitaryBranch, string> = {
  'Air Force':
    'https://upload.wikimedia.org/wikipedia/commons/6/66/F-16_Fighting_Falcon.jpg',
  'Ground Troops':
    'https://upload.wikimedia.org/wikipedia/commons/0/01/M1A2_Abrams_firing.jpg',
  Navy: 'https://upload.wikimedia.org/wikipedia/commons/9/95/Carlo_Margottini_%28F_592%29_04.JPG',
};

async function syncCountryArsenal(
  db: D1Database,
  countryId: string
): Promise<number> {
  const sources = WIKI_PAGE_OVERRIDES[countryId];
  if (!sources) return 0;

  await ensureSeeded(db);

  // Clear + reinsert happens in one D1 batch (a transaction), so a failed
  // scrape can never leave the country half-empty.
  const statements: D1PreparedStatement[] = [
    db
      .prepare(
        'DELETE FROM country_inventory WHERE country_id = ? AND equipment_id LIKE ?'
      )
      .bind(countryId, `wiki-${countryId}-%`),
    db
      .prepare('DELETE FROM equipment WHERE id LIKE ?')
      .bind(`wiki-${countryId}-%`),
  ];
  const seenNames = new Set<string>();
  let totalAdded = 0;

  for (const src of sources) {
    try {
      const apiUrl = `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(
        src.page
      )}&prop=text&format=json&origin=*`;

      const res = await fetch(apiUrl, {
        headers: {
          'User-Agent': 'AegisDefenseRadar/1.0 (https://workers.dev)',
        },
      });
      if (!res.ok) continue;

      const json = (await res.json()) as {
        parse?: { text?: { '*'?: string } };
      };
      const html = json?.parse?.text?.['*'];
      if (!html) continue;

      const tables =
        html.match(
          /<table[^>]*class="[^"]*wikitable[^"]*"[^>]*>[\s\S]*?<\/table>/gi
        ) ?? [];
      let branchCount = 0;

      for (const table of tables) {
        if (branchCount >= 28) break;
        const rows = table.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) ?? [];
        if (rows.length < 2) continue;

        const headerRow = rows[0] ?? '';
        const headerCells = (
          headerRow.match(/<th[^>]*>[\s\S]*?<\/th>/gi) ?? []
        ).map((h) => stripHtml(h).toLowerCase());

        const nameCol = headerCells.findIndex((h) =>
          /(aircraft|name|model|equipment|vehicle|vessel|ship|class|system|weapon)/.test(
            h
          )
        );
        const originCol = headerCells.findIndex((h) =>
          /(origin|country|manufacturer|builder)/.test(h)
        );
        const typeCol = headerCells.findIndex((h) =>
          /(type|role|category|class)/.test(h)
        );
        const qtyCol = headerCells.findIndex((h) =>
          /(in service|quantity|number|active|total|inventory)/.test(h)
        );

        for (const row of rows.slice(1)) {
          if (branchCount >= 28) break;
          const cells = row.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/gi) ?? [];
          if (cells.length < 2) continue;

          const nameIdx = nameCol >= 0 && nameCol < cells.length ? nameCol : 0;
          let rawName = stripHtml(cells[nameIdx]);
          if (
            !rawName ||
            rawName.length < 2 ||
            rawName.length > 65 ||
            /^(total|notes|image|name|model|unknown|various|n\/a)/i.test(
              rawName
            )
          ) {
            continue;
          }

          // Clean parenthetical clutter
          rawName = rawName.replace(/\(.*?\)/g, '').trim();
          const key = `${src.branch}:${rawName.toLowerCase()}`;
          if (seenNames.has(key)) continue;
          seenNames.add(key);

          // Extract image from row (skip tiny flag icons)
          const imgs = [...row.matchAll(/<img[^>]+src="([^"]+)"[^>]*>/gi)]
            .map((m) => m[1])
            .filter(
              (u) =>
                !/(Flag_of|Roundel|Emblem|COA|Coat_of_arms|Icon|Blank)/i.test(u)
            );
          const imageUrl = imgs[0]
            ? normalizeWikiThumb(imgs[0])
            : DEFAULT_BRANCH_IMAGE[src.branch];

          const origin =
            originCol >= 0 && originCol < cells.length
              ? stripHtml(cells[originCol]).slice(0, 32) || 'International'
              : 'Verified Inventory';

          const role =
            typeCol >= 0 && typeCol < cells.length && typeCol !== nameIdx
              ? stripHtml(cells[typeCol]).slice(0, 48) ||
                `${src.branch} Platform`
              : `${src.branch} System`;

          const qtyRaw =
            qtyCol >= 0 && qtyCol < cells.length
              ? stripHtml(cells[qtyCol]).slice(0, 28)
              : '';
          const quantity = qtyRaw && /\d/.test(qtyRaw) ? qtyRaw : 'In Service';

          const eqId = `wiki-${countryId}-${slugify(rawName)}`;

          // Scraped rows are unrated: no invented scores or verdict.
          const ratings = {
            capability: 0,
            reliability: 0,
            costEfficiency: 0,
            combatProven: 0,
            overall: 0,
          };

          statements.push(
            db
              .prepare(
                `INSERT OR IGNORE INTO equipment
                (id, name, role, branch, manufacturer, origin_country, unit_cost, image_url, verdict, ratings_json, summary, strengths_json, weaknesses_json, specs_json)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
              )
              .bind(
                eqId,
                rawName,
                role,
                src.branch,
                origin,
                origin,
                'Classified / Est.',
                imageUrl,
                'Unrated',
                JSON.stringify(ratings),
                `${rawName} (${role}) operated in active service. Automatically synced from open-source defense order-of-battle records.`,
                JSON.stringify([
                  `Active ${src.branch} platform in national inventory`,
                  `Integrated into national defense doctrine (${origin} origin)`,
                ]),
                JSON.stringify([
                  'Detailed unit-cost & classified readiness metrics require manual analyst review',
                ]),
                JSON.stringify([
                  { label: 'Branch', value: src.branch },
                  { label: 'Origin', value: origin },
                  { label: 'Role', value: role.slice(0, 22) },
                  { label: 'Status', value: 'Active' },
                ])
              )
          );

          statements.push(
            db
              .prepare(
                `INSERT OR IGNORE INTO country_inventory (country_id, equipment_id, branch, quantity, status, note)
                VALUES (?, ?, ?, ?, ?, ?)`
              )
              .bind(
                countryId,
                eqId,
                src.branch,
                quantity,
                /order|planned|future/i.test(quantity) ? 'On Order' : 'Active',
                `Auto-synced ${src.branch} inventory record.`
              )
          );

          branchCount++;
          totalAdded++;
        }
      }
    } catch {
      // Continue syncing remaining branches if one page fails
    }
  }

  // One batch = one transaction: the deletes and inserts are all-or-nothing.
  await db.batch(statements);

  return totalAdded;
}

async function ensureSeeded(db: D1Database) {
  const countRow = await db
    .prepare('SELECT COUNT(*) as cnt FROM countries')
    .first<{ cnt: number }>();

  if (countRow && countRow.cnt > 0) return;

  const statements: D1PreparedStatement[] = [];

  for (const eq of EQUIPMENT) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO equipment
          (id, name, role, branch, manufacturer, origin_country, unit_cost, image_url, verdict, ratings_json, summary, strengths_json, weaknesses_json, specs_json)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          eq.id,
          eq.name,
          eq.role,
          eq.branch,
          eq.manufacturer,
          eq.originCountry,
          eq.unitCost,
          eq.imageUrl,
          eq.verdict,
          JSON.stringify(eq.ratings),
          eq.summary,
          JSON.stringify(eq.strengths),
          JSON.stringify(eq.weaknesses),
          JSON.stringify(eq.specs)
        )
    );
  }

  for (const c of COUNTRIES) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO countries
          (id, name, code, flag, region, global_rank, power_trend, map_coords_json, hero_image_url, active_personnel, active_personnel_num, economy_json, budget_history_json, suppliers_json, right_track_json)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          c.id,
          c.name,
          c.code,
          c.flag,
          c.region,
          c.globalRank,
          c.powerTrend,
          JSON.stringify(c.mapCoords),
          c.heroImageUrl,
          c.activePersonnel,
          c.activePersonnelNum,
          JSON.stringify(c.economy),
          JSON.stringify(c.budgetHistory),
          JSON.stringify(c.suppliers),
          JSON.stringify(c.rightTrack)
        )
    );

    for (const inv of c.inventory) {
      statements.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO country_inventory (country_id, equipment_id, branch, quantity, status, note)
            VALUES (?, ?, ?, ?, ?, ?)`
          )
          .bind(
            c.id,
            inv.equipmentId,
            inv.branch,
            inv.quantity,
            inv.status,
            inv.note ?? null
          )
      );
    }

    for (const deal of c.deals) {
      statements.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO procurement_deals
            (id, country_id, title, supplier, stage, value, branch, date, summary, confidence, source)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            deal.id,
            c.id,
            deal.title,
            deal.supplier,
            deal.stage,
            deal.value,
            deal.branch,
            deal.date,
            deal.summary,
            deal.confidence ?? null,
            deal.source ?? null
          )
      );
    }
  }

  const nowIso = new Date().toISOString();
  for (const item of RADAR_ITEMS) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO radar_items
          (id, title, category, country_id, country_name, country_flag, company, source, source_tier, published_at, timestamp_label, confidence, impact, summary, image_url, link)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          item.id,
          item.title,
          item.category,
          item.countryId,
          item.countryName,
          item.countryFlag,
          item.company ?? null,
          item.source,
          item.sourceTier,
          nowIso,
          item.timestamp,
          item.confidence,
          item.impact,
          item.summary,
          item.imageUrl ?? null,
          null
        )
    );
  }

  if (statements.length > 0) {
    await runBatched(db, statements);
  }
}

/** Attribute a news item to a tracked country (names first, then aliases). */
function matchCountry(text: string) {
  const lower = text.toLowerCase();
  const longestFirst = [...COUNTRY_REGISTRY].sort(
    (a, b) => b.name.length - a.name.length
  );
  for (const country of longestFirst) {
    if (lower.includes(country.name.toLowerCase())) return country;
  }
  for (const country of COUNTRY_REGISTRY) {
    const aliases = COUNTRY_MATCH_ALIASES[country.id];
    if (aliases?.some((alias) => lower.includes(alias))) return country;
  }
  return null;
}

async function hashRadarId(input: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-1',
    new TextEncoder().encode(input)
  );
  const hex = [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  return `rss-${hex.slice(0, 28)}`;
}

async function syncLiveRss(db: D1Database): Promise<number> {
  await ensureSeeded(db);
  let inserted = 0;

  for (const feed of RSS_FEEDS) {
    try {
      const res = await fetch(feed.url, {
        headers: { 'User-Agent': 'AegisDefenseRadar/1.0' },
      });
      if (!res.ok) continue;
      const xml = await res.text();
      const itemBlocks = xml.match(/<item>([\s\S]*?)<\/item>/gi) ?? [];

      const statements: D1PreparedStatement[] = [];

      for (const block of itemBlocks.slice(0, 10)) {
        const title = extractTag(block, 'title');
        const desc = extractTag(block, 'description');
        const pubDate =
          extractTag(block, 'pubDate') || new Date().toISOString();
        const link = extractTag(block, 'link');
        if (!title) continue;

        const combined = `${title} ${desc}`.toLowerCase();
        const matchedCountry = matchCountry(`${title} ${desc}`);
        if (!matchedCountry) continue;

        const category = classifyCategory(`${title} ${desc}`);
        const company = DEFENSE_COMPANIES.find((comp) =>
          combined.includes(comp.toLowerCase())
        );
        const imageUrl = extractImage(block);
        const id = await hashRadarId(link || title);
        const isoDate = Number.isNaN(Date.parse(pubDate))
          ? new Date().toISOString()
          : new Date(pubDate).toISOString();

        statements.push(
          db
            .prepare(
              `INSERT OR IGNORE INTO radar_items
              (id, title, category, country_id, country_name, country_flag, company, source, source_tier, published_at, timestamp_label, confidence, impact, summary, image_url, link)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(
              id,
              title,
              category,
              matchedCountry.id,
              matchedCountry.name,
              flagEmoji(matchedCountry.iso2),
              company ?? null,
              feed.name,
              feed.tier,
              isoDate,
              formatRelativeTime(isoDate),
              category === 'Rumor' ? 'Likely' : 'Confirmed',
              'High',
              desc.slice(0, 220) + (desc.length > 220 ? '...' : ''),
              imageUrl ?? null,
              link || null
            )
        );
      }

      if (statements.length > 0) {
        await runBatched(db, statements);
        inserted += statements.length;
      }
    } catch {
      // Skip feed errors gracefully
    }
  }

  return inserted;
}

interface BootstrapOptions {
  equipmentLimit?: number;
  equipmentOffset?: number;
}

async function readBootstrap(db: D1Database, options: BootstrapOptions = {}) {
  await ensureSeeded(db);

  const equipmentStatement =
    options.equipmentLimit !== undefined
      ? db
          .prepare('SELECT * FROM equipment ORDER BY name ASC LIMIT ? OFFSET ?')
          .bind(options.equipmentLimit, options.equipmentOffset ?? 0)
      : db.prepare('SELECT * FROM equipment');

  const [eqRows, countryRows, invRows, dealRows, radarRows] = await Promise.all(
    [
      equipmentStatement.all<Record<string, string>>(),
      db
        .prepare('SELECT * FROM countries ORDER BY global_rank ASC')
        .all<Record<string, string | number>>(),
      db
        .prepare('SELECT * FROM country_inventory')
        .all<Record<string, string>>(),
      db
        .prepare('SELECT * FROM procurement_deals')
        .all<Record<string, string>>(),
      db
        .prepare(
          'SELECT * FROM radar_items ORDER BY published_at DESC LIMIT 30'
        )
        .all<Record<string, string>>(),
    ]
  );

  const equipment: Equipment[] = eqRows.results.map((r) => ({
    id: r.id,
    name: r.name,
    role: r.role,
    branch: r.branch as Equipment['branch'],
    manufacturer: r.manufacturer,
    originCountry: r.origin_country,
    unitCost: r.unit_cost,
    imageUrl: r.image_url,
    verdict: r.verdict as Equipment['verdict'],
    ratings: JSON.parse(r.ratings_json),
    summary: r.summary,
    strengths: JSON.parse(r.strengths_json),
    weaknesses: JSON.parse(r.weaknesses_json),
    specs: JSON.parse(r.specs_json),
  }));

  const countries: CountryDossier[] = countryRows.results.map((c) => ({
    id: String(c.id),
    name: String(c.name),
    code: String(c.code),
    flag: String(c.flag),
    region: String(c.region),
    globalRank: Number(c.global_rank),
    powerTrend: c.power_trend as CountryDossier['powerTrend'],
    mapCoords: JSON.parse(String(c.map_coords_json)),
    heroImageUrl: String(c.hero_image_url),
    activePersonnel: String(c.active_personnel),
    activePersonnelNum: Number(c.active_personnel_num),
    economy: JSON.parse(String(c.economy_json)),
    budgetHistory: JSON.parse(String(c.budget_history_json)),
    suppliers: JSON.parse(String(c.suppliers_json)),
    rightTrack: JSON.parse(String(c.right_track_json)),
    inventory: invRows.results
      .filter((i) => i.country_id === c.id)
      .map((i) => ({
        equipmentId: i.equipment_id,
        branch: i.branch as Equipment['branch'],
        quantity: i.quantity,
        status: i.status as CountryDossier['inventory'][number]['status'],
        note: i.note || undefined,
      })),
    deals: dealRows.results
      .filter((d) => d.country_id === c.id)
      .map((d) => ({
        id: d.id,
        title: d.title,
        supplier: d.supplier,
        stage: d.stage as CountryDossier['deals'][number]['stage'],
        value: d.value,
        branch: d.branch as Equipment['branch'],
        date: d.date,
        summary: d.summary,
        confidence:
          (d.confidence as CountryDossier['deals'][number]['confidence']) ||
          undefined,
        source: d.source || undefined,
      })),
  }));

  const radarItems: RadarItem[] = radarRows.results.map((r) => ({
    id: r.id,
    title: r.title,
    category: r.category as RadarItem['category'],
    countryId: r.country_id,
    countryName: r.country_name,
    countryFlag: r.country_flag,
    company: r.company || undefined,
    source: r.source,
    sourceTier: r.source_tier as RadarItem['sourceTier'],
    publishedAt: r.published_at,
    timestamp: Number.isNaN(Date.parse(r.published_at))
      ? r.timestamp_label
      : formatRelativeTime(r.published_at),
    confidence: r.confidence as RadarItem['confidence'],
    impact: r.impact as RadarItem['impact'],
    summary: r.summary,
    imageUrl: r.image_url || undefined,
    link: r.link || undefined,
  }));

  return { countries, equipment, radarItems };
}

app.get('/api/bootstrap', async (c) => {
  if (await isRateLimited(c)) {
    return c.json({ error: 'Too many requests.' }, 429);
  }
  const db = getDb(c.env);
  const rawLimit = Number(c.req.query('equipmentLimit'));
  const rawOffset = Number(c.req.query('equipmentOffset'));
  const equipmentLimit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(Math.floor(rawLimit), 500)
      : undefined;
  const equipmentOffset =
    Number.isFinite(rawOffset) && rawOffset > 0 ? Math.floor(rawOffset) : 0;

  const data = await readBootstrap(db, { equipmentLimit, equipmentOffset });
  c.header('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  return c.json(data);
});

app.post('/api/sync', async (c) => {
  if (await isRateLimited(c)) {
    return c.json({ error: 'Too many requests.' }, 429);
  }
  if (!canTriggerSync(c.req.raw, c.env)) {
    return c.json({ error: 'Sync requires authorization.' }, 401);
  }
  const db = getDb(c.env);
  const synced = await syncLiveRss(db);
  const data = await readBootstrap(db);
  return c.json({ synced, ...data });
});

app.post('/api/sync-arsenal/:countryId', async (c) => {
  if (await isRateLimited(c)) {
    return c.json({ error: 'Too many requests.' }, 429);
  }
  if (!canTriggerSync(c.req.raw, c.env)) {
    return c.json({ error: 'Sync requires authorization.' }, 401);
  }
  const db = getDb(c.env);
  const countryId = c.req.param('countryId');
  const added = await syncCountryArsenal(db, countryId);
  const data = await readBootstrap(db);
  return c.json({ added, ...data });
});

app.all('*', async (c) => {
  // API-only deployments have no static assets to fall back to.
  if (!c.env.ASSETS) return c.json({ error: 'Not found' }, 404);
  const response = await c.env.ASSETS.fetch(c.req.raw);
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(name, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
});

export default {
  fetch: app.fetch,
  async scheduled(_event: unknown, env: Bindings) {
    const db = getDb(env);
    await syncLiveRss(db);
    // Rotate through countries automatically on each 4h Cron run
    const ids = Object.keys(WIKI_PAGE_OVERRIDES);
    const slot = Math.floor(Date.now() / (4 * 3600 * 1000)) % ids.length;
    await syncCountryArsenal(db, ids[slot]);
  },
};
