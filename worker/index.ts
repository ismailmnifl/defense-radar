import { Hono } from 'hono';
import { COUNTRIES, EQUIPMENT, RADAR_ITEMS } from '../src/data/mockData';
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
  aegis_radar_db?: D1Database;
  DB?: D1Database;
  ASSETS: Fetcher;
};

const app = new Hono<{ Bindings: Bindings }>();

function getDb(env: Bindings): D1Database {
  const db = env.aegis_radar_db ?? env.DB;
  if (!db) throw new Error('D1 database binding not found');
  return db;
}

async function runBatched(db: D1Database, statements: D1PreparedStatement[]) {
  const chunkSize = 45;
  for (let i = 0; i < statements.length; i += chunkSize) {
    await db.batch(statements.slice(i, i + chunkSize));
  }
}

const RSS_FEEDS = [
  {
    name: 'Breaking Defense',
    url: 'https://breakingdefense.com/feed/',
    tier: 'Tier 2 · Defense Press' as const,
  },
  {
    name: 'Naval News',
    url: 'https://www.navalnews.com/feed/',
    tier: 'Tier 2 · Defense Press' as const,
  },
  {
    name: 'The Defense Post',
    url: 'https://www.thedefensepost.com/feed/',
    tier: 'Tier 2 · Defense Press' as const,
  },
];

const COUNTRY_MATCHERS = [
  { id: 'mar', name: 'Morocco', flag: '🇲🇦', terms: ['morocco', 'moroccan', 'rabat', 'far '] },
  { id: 'usa', name: 'United States', flag: '🇺🇸', terms: ['u.s.', 'united states', 'pentagon', 'usaf', 'us navy', 'usmc', 'american'] },
  { id: 'chn', name: 'China', flag: '🇨🇳', terms: ['china', 'chinese', 'beijing', 'pla ', 'plan ', 'plaaf'] },
  { id: 'fra', name: 'France', flag: '🇫🇷', terms: ['france', 'french', 'paris', 'dassault', 'rafale'] },
  { id: 'gbr', name: 'United Kingdom', flag: '🇬🇧', terms: ['uk ', 'u.k.', 'britain', 'british', 'royal navy', 'raf ', 'london'] },
  { id: 'deu', name: 'Germany', flag: '🇩🇪', terms: ['germany', 'german', 'berlin', 'bundeswehr', 'rheinmetall'] },
  { id: 'jpn', name: 'Japan', flag: '🇯🇵', terms: ['japan', 'japanese', 'tokyo', 'jsdf', 'jmsdf'] },
  { id: 'pol', name: 'Poland', flag: '🇵🇱', terms: ['poland', 'polish', 'warsaw'] },
  { id: 'kor', name: 'South Korea', flag: '🇰🇷', terms: ['south korea', 'korean', 'seoul', 'hanwha', 'kai '] },
  { id: 'tur', name: 'Turkey', flag: '🇹🇷', terms: ['turkey', 'turkish', 'türkiye', 'ankara', 'baykar'] },
];

const WIKI_ARSENAL_SOURCES: Record<
  string,
  { branch: MilitaryBranch; page: string }[]
> = {
  mar: [
    { branch: 'Air Force', page: 'Royal_Moroccan_Air_Force' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_Royal_Moroccan_Army' },
    { branch: 'Navy', page: 'Royal_Moroccan_Navy' },
  ],
  usa: [
    { branch: 'Air Force', page: 'List_of_active_United_States_military_aircraft' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_United_States_Army' },
    { branch: 'Navy', page: 'List_of_current_ships_of_the_United_States_Navy' },
    { branch: 'Marines', page: 'List_of_vehicles_of_the_United_States_Marine_Corps' },
  ],
  chn: [
    { branch: 'Air Force', page: "List_of_active_People's_Liberation_Army_aircraft" },
    { branch: 'Ground Troops', page: "List_of_equipment_of_the_People's_Liberation_Army_Ground_Force" },
    { branch: 'Navy', page: "List_of_ships_of_the_People's_Liberation_Army_Navy" },
  ],
  fra: [
    { branch: 'Air Force', page: 'List_of_active_French_military_aircraft' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_French_Army' },
    { branch: 'Navy', page: 'List_of_active_French_Navy_ships' },
  ],
  gbr: [
    { branch: 'Air Force', page: 'List_of_active_United_Kingdom_military_aircraft' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_British_Army' },
    { branch: 'Navy', page: 'List_of_active_Royal_Navy_ships' },
  ],
  deu: [
    { branch: 'Air Force', page: 'List_of_active_German_military_aircraft' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_German_Army' },
    { branch: 'Navy', page: 'List_of_active_German_Navy_ships' },
  ],
  jpn: [
    { branch: 'Air Force', page: 'List_of_active_Japanese_military_aircraft' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_Japan_Ground_Self-Defense_Force' },
    { branch: 'Navy', page: 'List_of_active_Japan_Maritime_Self-Defense_Force_ships' },
  ],
  pol: [
    { branch: 'Air Force', page: 'List_of_equipment_of_Polish_Air_Force' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_Polish_Land_Forces' },
    { branch: 'Navy', page: 'List_of_ships_of_the_Polish_Navy' },
  ],
  kor: [
    { branch: 'Air Force', page: 'List_of_equipment_of_the_Republic_of_Korea_Air_Force' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_Republic_of_Korea_Army' },
    { branch: 'Navy', page: 'List_of_ships_of_the_Republic_of_Korea_Navy' },
  ],
  tur: [
    { branch: 'Air Force', page: 'List_of_active_Turkish_Air_Force_aircraft' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_Turkish_Land_Forces' },
    { branch: 'Navy', page: 'List_of_active_Turkish_Navy_ships' },
  ],
};

const COMPANIES = [
  'Lockheed Martin',
  'Boeing',
  'Raytheon',
  'Northrop Grumman',
  'General Dynamics',
  'BAE Systems',
  'Dassault',
  'Rheinmetall',
  'KNDS',
  'Baykar',
  'Hanwha',
  'Hyundai Rotem',
  'Naval Group',
  'Mitsubishi',
  'HII',
];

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
  const match = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match ? stripHtml(match[1]) : '';
}

function extractImage(xml: string): string | undefined {
  const mediaMatch = xml.match(/<(?:media:content|enclosure|media:thumbnail)[^>]+url=["']([^"']+)["']/i);
  if (mediaMatch?.[1]) return mediaMatch[1];
  const imgMatch = xml.match(/<img[^>]+src=["']([^"']+)["']/i);
  return imgMatch?.[1];
}

function classifyCategory(text: string): RadarCategory {
  const lower = text.toLowerCase();
  if (/(rumor|talks|weigh|consider|eyeing|potential|reportedly|negotiating)/.test(lower)) {
    return 'Rumor';
  }
  if (/(budget|gdp|spending|economy|export|industry|contract value|billion|funding)/.test(lower)) {
    return 'Economy';
  }
  if (/(deploy|drill|exercise|sail|patrol|intercept|strike|movement|carrier|fleet)/.test(lower)) {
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
  Navy:
    'https://upload.wikimedia.org/wikipedia/commons/9/95/Carlo_Margottini_%28F_592%29_04.JPG',
  Marines:
    'https://upload.wikimedia.org/wikipedia/commons/0/07/USMarines_AAV_Iraq_apr_2004_116_hires.jpg',
};

async function syncCountryArsenal(db: D1Database, countryId: string): Promise<number> {
  const sources = WIKI_ARSENAL_SOURCES[countryId];
  if (!sources) return 0;

  await ensureSeeded(db);

  // Clear previously synced wiki entries for this country so it stays fresh
  await db
    .prepare("DELETE FROM country_inventory WHERE country_id = ? AND equipment_id LIKE 'wiki-%'")
    .bind(countryId)
    .run();

  const statements: D1PreparedStatement[] = [];
  const seenNames = new Set<string>();
  let totalAdded = 0;

  for (const src of sources) {
    try {
      const apiUrl = `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(
        src.page
      )}&prop=text&format=json&origin=*`;

      const res = await fetch(apiUrl, {
        headers: { 'User-Agent': 'AegisDefenseRadar/1.0 (https://workers.dev)' },
      });
      if (!res.ok) continue;

      const json = (await res.json()) as { parse?: { text?: { '*'?: string } } };
      const html = json?.parse?.text?.['*'];
      if (!html) continue;

      const tables = html.match(/<table[^>]*class="[^"]*wikitable[^"]*"[^>]*>[\s\S]*?<\/table>/gi) ?? [];
      let branchCount = 0;

      for (const table of tables) {
        if (branchCount >= 28) break;
        const rows = table.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) ?? [];
        if (rows.length < 2) continue;

        const headerCells = (rows[0].match(/<th[^>]*>[\s\S]*?<\/th>/gi) ?? []).map((h) =>
          stripHtml(h).toLowerCase()
        );

        const nameCol = headerCells.findIndex((h) =>
          /(aircraft|name|model|equipment|vehicle|vessel|ship|class|system|weapon)/.test(h)
        );
        const originCol = headerCells.findIndex((h) =>
          /(origin|country|manufacturer|builder)/.test(h)
        );
        const typeCol = headerCells.findIndex((h) => /(type|role|category|class)/.test(h));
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
            /^(total|notes|image|name|model|unknown|various|n\/a)/i.test(rawName)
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
              ? stripHtml(cells[typeCol]).slice(0, 48) || `${src.branch} Platform`
              : `${src.branch} System`;

          const qtyRaw =
            qtyCol >= 0 && qtyCol < cells.length
              ? stripHtml(cells[qtyCol]).slice(0, 28)
              : '';
          const quantity = qtyRaw && /\d/.test(qtyRaw) ? qtyRaw : 'In Service';

          const eqId = `wiki-${countryId}-${slugify(rawName)}`;

          const ratings = {
            capability: 8.2,
            reliability: 8.4,
            costEfficiency: 8.0,
            combatProven: 8.3,
            overall: 8.2,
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
                'Good',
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
                `INSERT INTO country_inventory (country_id, equipment_id, branch, quantity, status, note)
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

  if (statements.length > 0) {
    await runBatched(db, statements);
  }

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
            `INSERT INTO country_inventory (country_id, equipment_id, branch, quantity, status, note)
            VALUES (?, ?, ?, ?, ?, ?)`
          )
          .bind(c.id, inv.equipmentId, inv.branch, inv.quantity, inv.status, inv.note ?? null)
      );
    }

    for (const deal of c.deals) {
      statements.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO procurement_deals
            (id, country_id, title, supplier, stage, value, branch, date, summary)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
            deal.summary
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
        const pubDate = extractTag(block, 'pubDate') || new Date().toISOString();
        const link = extractTag(block, 'link');
        if (!title) continue;

        const combined = `${title} ${desc}`.toLowerCase();
        const matchedCountry = COUNTRY_MATCHERS.find((m) =>
          m.terms.some((t) => combined.includes(t))
        );
        if (!matchedCountry) continue;

        const category = classifyCategory(`${title} ${desc}`);
        const company = COMPANIES.find((comp) =>
          combined.includes(comp.toLowerCase())
        );
        const imageUrl = extractImage(block);
        const id = `rss-${btoa(unescape(encodeURIComponent(link || title))).slice(0, 28)}`;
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
              matchedCountry.flag,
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

async function readBootstrap(db: D1Database) {
  await ensureSeeded(db);

  const [eqRows, countryRows, invRows, dealRows, radarRows] = await Promise.all([
    db.prepare('SELECT * FROM equipment').all<Record<string, string>>(),
    db
      .prepare('SELECT * FROM countries ORDER BY global_rank ASC')
      .all<Record<string, string | number>>(),
    db.prepare('SELECT * FROM country_inventory').all<Record<string, string>>(),
    db.prepare('SELECT * FROM procurement_deals').all<Record<string, string>>(),
    db
      .prepare('SELECT * FROM radar_items ORDER BY published_at DESC LIMIT 30')
      .all<Record<string, string>>(),
  ]);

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
    timestamp: formatRelativeTime(r.published_at) || r.timestamp_label,
    confidence: r.confidence as RadarItem['confidence'],
    impact: r.impact as RadarItem['impact'],
    summary: r.summary,
    imageUrl: r.image_url || undefined,
  }));

  return { countries, equipment, radarItems };
}

app.get('/api/bootstrap', async (c) => {
  const db = getDb(c.env);
  const data = await readBootstrap(db);
  return c.json(data);
});

app.post('/api/sync', async (c) => {
  const db = getDb(c.env);
  const synced = await syncLiveRss(db);
  const data = await readBootstrap(db);
  return c.json({ synced, ...data });
});

app.post('/api/sync-arsenal/:countryId', async (c) => {
  const db = getDb(c.env);
  const countryId = c.req.param('countryId');
  const added = await syncCountryArsenal(db, countryId);
  const data = await readBootstrap(db);
  return c.json({ added, ...data });
});

app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

export default {
  fetch: app.fetch,
  async scheduled(_event: unknown, env: Bindings) {
    const db = getDb(env);
    await syncLiveRss(db);
    // Rotate through countries automatically on each 4h Cron run
    const ids = Object.keys(WIKI_ARSENAL_SOURCES);
    const slot = Math.floor(Date.now() / (4 * 3600 * 1000)) % ids.length;
    await syncCountryArsenal(db, ids[slot]);
  },
};