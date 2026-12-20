import * as cheerio from 'cheerio';
import type { MilitaryBranch } from '../../src/types/defense';
import { cleanText, looksLikeAircraft } from './normalize';
import {
  USER_AGENT,
  WIKI_PAGE_OVERRIDES,
  COUNTRY_MATCH_ALIASES,
} from './sources';

export interface WikiEquipmentRow {
  name: string;
  branch: MilitaryBranch;
  role: string;
  origin: string;
  quantity: string;
  imageUrl?: string;
  wikiTitle?: string;
  section?: string;
  page: string;
}

const WIKI_API = 'https://en.wikipedia.org/w/api.php';
const MAX_ROWS_PER_PAGE = 250;
const MIN_INTERVAL_MS = 1100;

/** Gear that is not a military platform/weapon - kept out of the catalog. */
const EXCLUDED_NAME_PATTERN =
  /(uniform|\bboots?\b|\bpatch\b|insignia|\bberet\b|\bbadge\b|\brank\b)/i;

/** Historical/retired pages and sections we should not treat as active arsenal. */
const HISTORICAL_PATTERN =
  /(former|retired|withdrawn|historical|world war|cold war|decommissioned|museum|proposed|cancelled|obsolete)/i;

let lastRequestAt = 0;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Honor Retry-After (seconds or HTTP date), capped at one minute. */
function retryAfterMs(value: string | null): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) {
    return Math.min(Math.max(seconds, 0) * 1000, 60_000);
  }
  const date = Date.parse(value);
  return Number.isNaN(date)
    ? null
    : Math.min(Math.max(date - Date.now(), 0), 60_000);
}

/**
 * Sequential polite fetch: Wikipedia asks for <= 1 request/second. Retries
 * 429/5xx with exponential backoff, honoring Retry-After when provided.
 */
async function politeFetch(url: string): Promise<Response> {
  const init = {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  };
  const maxAttempts = 3;

  for (let attempt = 0; ; attempt += 1) {
    const wait = MIN_INTERVAL_MS - (Date.now() - lastRequestAt);
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();
    const res = await fetch(url, init);
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= maxAttempts - 1) return res;
    const backoff =
      retryAfterMs(res.headers.get('retry-after')) ?? 4000 * 2 ** attempt;
    await sleep(backoff);
  }
}

async function searchPages(query: string, limit = 3): Promise<string[]> {
  const url = `${WIKI_API}?action=query&list=search&srsearch=${encodeURIComponent(
    query
  )}&srlimit=${limit}&format=json&formatversion=2`;
  const res = await politeFetch(url);
  if (!res.ok) return [];
  const json = (await res.json()) as {
    query?: { search?: { title: string }[] };
  };
  return (json.query?.search ?? []).map((entry) => entry.title);
}

export async function fetchParsedHtml(page: string): Promise<string | null> {
  const url = `${WIKI_API}?action=parse&page=${encodeURIComponent(
    page
  )}&prop=text&format=json&formatversion=2&redirects=1`;
  const res = await politeFetch(url);
  if (!res.ok) return null;
  const json = (await res.json()) as { parse?: { text?: string } };
  return json.parse?.text ?? null;
}

function branchForPage(title: string): MilitaryBranch {
  const lower = title.toLowerCase();
  if (
    /(navy|naval|ships?|fleet|maritime|submarine|marine|amphibious)/.test(lower)
  )
    return 'Navy';
  if (/(air force|aircraft|aviation|helicopter|drone|uav)/.test(lower))
    return 'Air Force';
  return 'Ground Troops';
}

/** Branch implied by a table's section heading, if any. */
function branchForHeading(heading: string): MilitaryBranch | null {
  const lower = heading.toLowerCase();
  if (!lower) return null;
  if (/(air force|aircraft|aviation|helicopter|drone|uav)/.test(lower))
    return 'Air Force';
  if (/(navy|naval|ships?|fleet|maritime|submarine|marine)/.test(lower))
    return 'Navy';
  if (/(army|ground|land force|infantry|armou?r|artillery)/.test(lower))
    return 'Ground Troops';
  return null;
}

/** Country-scoped category members: exact country name, no false positives. */
async function categoryPages(countryName: string): Promise<string[]> {
  const url = `${WIKI_API}?action=query&list=categorymembers&cmtitle=${encodeURIComponent(
    `Category:Military equipment of ${countryName}`
  )}&cmlimit=100&format=json&formatversion=2`;
  const res = await politeFetch(url);
  if (!res.ok) return [];
  const json = (await res.json()) as {
    query?: { categorymembers?: { title: string }[] };
  };
  return (json.query?.categorymembers ?? [])
    .map((member) => member.title)
    .filter((title) => !title.startsWith('Category:'));
}

/** Search one likely Wikipedia page per service branch. */
const BRANCH_SEARCHES: {
  branch: MilitaryBranch;
  query: (name: string) => string;
}[] = [
  { branch: 'Air Force', query: (name) => `${name} Air Force aircraft list` },
  { branch: 'Navy', query: (name) => `${name} Navy ships list` },
  { branch: 'Ground Troops', query: (name) => `${name} Army equipment list` },
];

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsTerm(haystack: string, term: string): boolean {
  const cleaned = term.trim().toLowerCase();
  if (!cleaned) return false;
  return new RegExp(`\\b${escapeRegExp(cleaned)}`).test(haystack);
}

/**
 * Positive country check for search candidates: the title must name the
 * country (or a known adjective/alias). This is stricter than "not another
 * country" and prevents pages like the Iranian Air Force sneaking in.
 */
function isTitleAboutCountry(
  title: string,
  countryId: string,
  countryName: string
): boolean {
  const lower = title.toLowerCase();
  if (containsTerm(lower, countryName)) return true;
  return (COUNTRY_MATCH_ALIASES[countryId] ?? []).some((alias) =>
    containsTerm(lower, alias)
  );
}

function normalizeWikiThumb(src: string): string {
  let url = src.startsWith('//') ? `https:${src}` : src;
  if (url.startsWith('/')) url = `https://en.wikipedia.org${url}`;
  // Wikimedia only serves specific thumbnail buckets (250/330/500/1280).
  // Prioritize 1280px high-res; SafeImage steps down if a file lacks it.
  return url.split('?')[0].replace(/\/\d+px-/, '/1280px-');
}

/** Nearest preceding heading, handling MediaWiki's <div class="mw-heading"> wrapper. */
function nearestHeading($: cheerio.CheerioAPI, table: cheerio.Element): string {
  let node = $(table).prev();
  while (node.length > 0) {
    if (node.is('h2, h3, h4, h5')) return node.text().trim();
    const inner = node.find('h2, h3, h4, h5').last();
    if (inner.length > 0) return inner.text().trim();
    node = node.prev();
  }
  return '';
}

/**
 * Infer a specific platform role from the Wikipedia section heading or name
 * when the table lacks an explicit Type/Role column (avoiding generic
 * "Navy System" / "Air Force System" labels).
 */
export function inferRoleFromContext(
  heading: string,
  name: string,
  branch: MilitaryBranch
): string {
  const combined = `${heading} ${name}`.toLowerCase();
  const rules: [RegExp, string][] = [
    [/\bsubmarines?\b|\bssn\b|\bssbn\b|\bssk\b|\bu-boat/, 'Submarine'],
    [/aircraft carriers?|helicopter carriers?/, 'Aircraft Carrier'],
    [
      /amphibious assault|\blhd\b|\blha\b|\blpd\b|\blsd\b/,
      'Amphibious Warfare Ship',
    ],
    [/\bdestroyers?\b|\bddg\b/, 'Destroyer'],
    [/\bfrigates?\b|\bffg\b|\bffm\b/, 'Frigate'],
    [/\bcorvettes?\b/, 'Corvette'],
    [
      /mine countermeasure|minesweeper|minehunter/,
      'Mine Countermeasures Vessel',
    ],
    [
      /patrol (boat|vessel|craft|ship)|offshore patrol|\bopv\b|coast guard/,
      'Patrol Vessel',
    ],
    [/fast attack craft|missile boat/, 'Fast Attack Craft'],
    [/landing craft|\blcu\b|\blcm\b|\blcac\b/, 'Landing Craft'],
    [
      /replenishment|oiler|tanker ship|auxiliary|support ship|icebreaker|survey/,
      'Auxiliary / Support Ship',
    ],
    [/attack helicopter/, 'Attack Helicopter'],
    [
      /transport helicopter|utility helicopter|helicopter|rotorcraft/,
      'Helicopter',
    ],
    [/unmanned aerial|\buav\b|\bucav\b|\bdrone\b/, 'Unmanned Aerial Vehicle'],
    [/fighter|interceptor|multirole/, 'Fighter Aircraft'],
    [/\bbomber\b/, 'Bomber Aircraft'],
    [/trainer|training aircraft/, 'Trainer Aircraft'],
    [/transport|cargo aircraft|airlifter/, 'Transport Aircraft'],
    [/tanker|aerial refueling/, 'Aerial Refueling Tanker'],
    [
      /awacs|aew&c|early warning|reconnaissance|surveillance|maritime patrol/,
      'Surveillance / Patrol Aircraft',
    ],
    [/main battle tank|\bmbt\b/, 'Main Battle Tank'],
    [/infantry fighting vehicle|\bifv\b/, 'Infantry Fighting Vehicle'],
    [/armou?red personnel carrier|\bapc\b/, 'Armored Personnel Carrier'],
    [/\bmrap\b|armou?red (car|vehicle)/, 'Armored Vehicle'],
    [/self-propelled (artillery|howitzer|gun)/, 'Self-Propelled Artillery'],
    [/multiple rocket|\bmlrs\b|rocket artillery/, 'Multiple Rocket Launcher'],
    [/howitzer|towed artillery|field gun/, 'Artillery / Howitzer'],
    [
      /air defen[cs]e|surface-to-air|\bsam\b|anti-aircraft/,
      'Air Defense System',
    ],
    [/anti-tank|\batgm\b/, 'Anti-Tank System'],
    [/assault rifle|battle rifle|carbine/, 'Assault Rifle'],
    [/sniper|anti-materiel/, 'Sniper Rifle'],
    [/machine gun/, 'Machine Gun'],
    [/submachine/, 'Submachine Gun'],
    [/pistol|sidearm|handgun/, 'Pistol / Sidearm'],
    [/grenade launcher/, 'Grenade Launcher'],
    [
      /helmet|body armor|plate carrier|night vision/,
      'Personal / Protective Gear',
    ],
    [
      /truck|utility vehicle|all-terrain|engineering/,
      'Military Utility Vehicle',
    ],
  ];

  for (const [pattern, label] of rules) {
    if (pattern.test(combined)) return label;
  }

  const cleanedHeading = cleanText(heading)
    .replace(/\[[^\]]*\]/g, '')
    .trim();
  if (
    cleanedHeading &&
    cleanedHeading.length <= 45 &&
    !/^(current|active|equipment|inventory|list|overview|notes?|references|see also)/i.test(
      cleanedHeading
    )
  ) {
    return cleanedHeading.replace(/s$/i, '');
  }

  return `${branch} System`;
}

export function parseTables(
  html: string,
  branch: MilitaryBranch,
  page: string
): WikiEquipmentRow[] {
  const $ = cheerio.load(html);
  const rows: WikiEquipmentRow[] = [];
  const seen = new Set<string>();

  $('table.wikitable')
    .slice(0, 25)
    .each((_, table) => {
      const heading = nearestHeading($, table);
      if (HISTORICAL_PATTERN.test(heading)) return;
      const tableBranch = branchForHeading(heading) ?? branch;

      const headerCells = $(table)
        .find('tr')
        .first()
        .find('th')
        .map((__, th) => $(th).text().trim().toLowerCase())
        .get();

      const nameCol = headerCells.findIndex((h) =>
        /(aircraft|name|model|equipment|vehicle|vessel|ship|class|system|weapon)/.test(
          h
        )
      );
      const originCol = headerCells.findIndex((h) =>
        /(origin|country|manufacturer|builder)/.test(h)
      );
      const typeCol = headerCells.findIndex((h) =>
        /(type|role|category)/.test(h)
      );
      const qtyCol = headerCells.findIndex((h) =>
        /(in service|quantity|number|active|total|inventory)/.test(h)
      );
      const classCol = headerCells.findIndex((h) => /\bclass\b/.test(h));

      let lastRowImage: string | undefined;

      $(table)
        .find('tr')
        .slice(1)
        .each((__, tr) => {
          if (rows.length >= MAX_ROWS_PER_PAGE) return false;

          const cells = $(tr).find('td, th');
          if (cells.length < 2) return;

          const nameIdx = nameCol >= 0 && nameCol < cells.length ? nameCol : 0;
          const nameCell = $(cells[nameIdx]);
          const wikiTitle = nameCell.find('a').first().attr('title')?.trim();
          let rawName = (() => {
            const clone = nameCell.clone();
            clone.find('br').replaceWith(' ');
            const links = clone
              .find('a')
              .map((___, a) => $(a).text().trim())
              .get()
              .filter(Boolean);
            const text = links.length > 1 ? links[0] : clone.text();
            return cleanText(text)
              .replace(/\(.*?\)/g, '')
              .trim();
          })();

          if (
            !rawName ||
            rawName.length < 2 ||
            rawName.length > 65 ||
            /^\d+$/.test(rawName) ||
            EXCLUDED_NAME_PATTERN.test(rawName) ||
            /^(total|notes?|image|name|model|unknown|various|n\/a|see also)/i.test(
              rawName
            )
          ) {
            return;
          }

          const key = `${tableBranch}:${rawName.toLowerCase()}`;
          if (seen.has(key)) return;
          seen.add(key);

          // A dedicated Class column is the right catalog unit for naval
          // tables: one entry per class instead of one per ship.
          if (
            tableBranch === 'Navy' &&
            classCol >= 0 &&
            classCol < cells.length &&
            classCol !== nameIdx &&
            !looksLikeAircraft(rawName, rawName.toLowerCase())
          ) {
            const className = cleanText($(cells[classCol]).text());
            if (className && className.length >= 2 && className.length <= 65) {
              rawName = className;
            }
          }

          const rowImages = $(tr)
            .find('img')
            .map((___, img) => $(img).attr('src') ?? '')
            .get()
            .filter(
              (src) =>
                src &&
                !/(Flag_of|Roundel|Emblem|COA|Coat_of_arms|Icon|Blank|Symbol)/i.test(
                  src
                )
            );
          if (rowImages[0]) lastRowImage = rowImages[0];
          // Variant rows grouped under a rowspan image have fewer cells:
          // reuse the image from the group's first row.
          const imgSrc =
            rowImages[0] ??
            (cells.length < headerCells.length ? lastRowImage : undefined);

          const originCell =
            originCol >= 0 && originCol < cells.length
              ? $(cells[originCol])
              : null;
          const originLinks = originCell
            ? originCell
                .find('a')
                .map((___, a) => $(a).text().trim())
                .get()
                .filter(Boolean)
            : [];
          const origin = originCell
            ? (originLinks.length > 1
                ? originLinks.join(' / ')
                : cleanText(originCell.text())
              ).slice(0, 40) || 'Unknown'
            : 'Unknown';

          const role =
            typeCol >= 0 && typeCol < cells.length && typeCol !== nameIdx
              ? cleanText($(cells[typeCol]).text()).slice(0, 60) ||
                inferRoleFromContext(heading, rawName, tableBranch)
              : inferRoleFromContext(heading, rawName, tableBranch);

          const qtyRaw =
            qtyCol >= 0 && qtyCol < cells.length
              ? cleanText($(cells[qtyCol]).text())
                  .slice(0, 30)
                  .replace(/[^a-z0-9)]+$/i, '')
              : '';

          rows.push({
            name: rawName,
            branch: tableBranch,
            role,
            origin,
            quantity: qtyRaw && /\d/.test(qtyRaw) ? qtyRaw : 'In Service',
            imageUrl: imgSrc ? normalizeWikiThumb(imgSrc) : undefined,
            wikiTitle,
            section: heading,
            page,
          });
        });
    });

  return rows;
}

export async function collectCountryEquipment(
  countryId: string,
  countryName: string
): Promise<WikiEquipmentRow[]> {
  const overrides = WIKI_PAGE_OVERRIDES[countryId];
  const targets: { page: string; branch?: MilitaryBranch }[] = [];
  if (overrides) {
    targets.push(...overrides);
  } else {
    // Country-scoped category members are far more reliable than search.
    const pages = new Set<string>(
      (await categoryPages(countryName)).filter(
        (title) =>
          /list of|equipment|ships|aircraft|armed forces/i.test(title) &&
          !HISTORICAL_PATTERN.test(title)
      )
    );

    // Ensure every service branch is represented (e.g. Finland's Air Force
    // is not in Category:Military equipment of Finland).
    const coveredBranches = new Set<MilitaryBranch>(
      [...pages].map((title) => branchForPage(title))
    );
    for (const search of BRANCH_SEARCHES) {
      if (coveredBranches.has(search.branch)) continue;
      const candidates = await searchPages(search.query(countryName), 5);
      const page = candidates.find(
        (title) =>
          isTitleAboutCountry(title, countryId, countryName) &&
          !HISTORICAL_PATTERN.test(title)
      );
      if (page) pages.add(page);
    }

    for (const page of [...pages].slice(0, 6)) targets.push({ page });
  }

  const results: WikiEquipmentRow[] = [];
  for (const target of targets.slice(0, 6)) {
    try {
      const html = await fetchParsedHtml(target.page);
      if (!html) continue;
      results.push(
        ...parseTables(
          html,
          target.branch ?? branchForPage(target.page),
          target.page
        )
      );
    } catch {
      // One unavailable page must not wipe the country's whole inventory.
      continue;
    }
  }
  return results;
}

/**
 * Intro extracts for equipment articles, batched 50 titles per request.
 * Titles are mapped through normalization/redirects back to the requested name.
 */
export async function fetchArticleExtracts(
  titles: string[]
): Promise<Map<string, string>> {
  const extracts = new Map<string, string>();

  for (let index = 0; index < titles.length; index += 50) {
    const batch = titles.slice(index, index + 50);
    const url = `${WIKI_API}?action=query&prop=extracts&exintro=1&explaintext=1&redirects=1&format=json&formatversion=2&titles=${encodeURIComponent(
      batch.join('|')
    )}`;
    const res = await politeFetch(url);
    if (!res.ok) continue;

    const json = (await res.json()) as {
      query?: {
        pages?: { title: string; extract?: string }[];
        redirects?: { from: string; to: string }[];
        normalized?: { from: string; to: string }[];
      };
    };

    const byTitle = new Map<string, string>();
    for (const page of json.query?.pages ?? []) {
      if (page.extract) byTitle.set(page.title, page.extract);
    }
    const normalized = new Map(
      (json.query?.normalized ?? []).map((entry) => [entry.from, entry.to])
    );
    const redirects = new Map(
      (json.query?.redirects ?? []).map((entry) => [entry.from, entry.to])
    );

    for (const title of batch) {
      const normalizedTitle = normalized.get(title) ?? title;
      const finalTitle = redirects.get(normalizedTitle) ?? normalizedTitle;
      const extract = byTitle.get(finalTitle);
      if (extract) extracts.set(title, extract);
    }
  }

  return extracts;
}

/**
 * Main thumbnail images for equipment articles, batched 50 titles per request
 * via MediaWiki's pageimages extension.
 */
export async function fetchPageImages(
  titles: string[]
): Promise<Map<string, string>> {
  const images = new Map<string, string>();

  for (let index = 0; index < titles.length; index += 50) {
    const batch = titles.slice(index, index + 50);
    const url = `${WIKI_API}?action=query&prop=pageimages&piprop=thumbnail&pithumbsize=1280&redirects=1&format=json&formatversion=2&titles=${encodeURIComponent(
      batch.join('|')
    )}`;
    const res = await politeFetch(url);
    if (!res.ok) continue;

    const json = (await res.json()) as {
      query?: {
        pages?: { title: string; thumbnail?: { source?: string } }[];
        redirects?: { from: string; to: string }[];
        normalized?: { from: string; to: string }[];
      };
    };

    const byTitle = new Map<string, string>();
    for (const page of json.query?.pages ?? []) {
      const src = page.thumbnail?.source;
      if (
        src &&
        !/(Flag_of|Roundel|Emblem|COA|Coat_of_arms|Icon|Blank|Symbol)/i.test(
          src
        )
      ) {
        byTitle.set(page.title, normalizeWikiThumb(src));
      }
    }
    const normalized = new Map(
      (json.query?.normalized ?? []).map((entry) => [entry.from, entry.to])
    );
    const redirects = new Map(
      (json.query?.redirects ?? []).map((entry) => [entry.from, entry.to])
    );

    for (const title of batch) {
      const normalizedTitle = normalized.get(title) ?? title;
      const finalTitle = redirects.get(normalizedTitle) ?? normalizedTitle;
      const src = byTitle.get(finalTitle);
      if (src) images.set(title, src);
    }
  }

  return images;
}
