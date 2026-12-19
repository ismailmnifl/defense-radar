import * as cheerio from 'cheerio';
import type { MilitaryBranch } from '../../src/types/defense';
import { cleanText } from './normalize';
import { USER_AGENT, WIKI_PAGE_OVERRIDES, COUNTRY_MATCH_ALIASES } from './sources';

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
const MAX_ROWS_PER_PAGE = 150;
const MIN_INTERVAL_MS = 1100;

/** Gear that is not a military platform/weapon - kept out of the catalog. */
const EXCLUDED_NAME_PATTERN =
  /(uniform|\bboots?\b|\bpatch\b|insignia|\bberet\b|\bbadge\b|\brank\b)/i;

let lastRequestAt = 0;

/** Sequential polite fetch: Wikipedia asks for <= 1 request/second. */
async function politeFetch(url: string): Promise<Response> {
  const wait = MIN_INTERVAL_MS - (Date.now() - lastRequestAt);
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastRequestAt = Date.now();
  const init = {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  };
  const res = await fetch(url, init);
  if (res.status === 429 || res.status >= 500) {
    await new Promise((resolve) => setTimeout(resolve, 4000));
    lastRequestAt = Date.now();
    return fetch(url, init);
  }
  return res;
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
  if (/(navy|naval|ships?|fleet|maritime|submarine|marine|amphibious)/.test(lower))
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
const BRANCH_SEARCHES: { branch: MilitaryBranch; query: (name: string) => string }[] = [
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
function isTitleAboutCountry(title: string, countryId: string, countryName: string): boolean {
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
  // 500px is the best quality/size compromise; the client falls back to
  // smaller buckets if a file lacks it, and upgrades heroes to 1280px.
  return url.split('?')[0].replace(/\/\d+px-/, '/500px-');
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

function parseTables(
  html: string,
  branch: MilitaryBranch,
  page: string
): WikiEquipmentRow[] {
  const $ = cheerio.load(html);
  const rows: WikiEquipmentRow[] = [];
  const seen = new Set<string>();

  $('table.wikitable')
    .slice(0, 12)
    .each((_, table) => {
      const heading = nearestHeading($, table);
      const tableBranch = branchForHeading(heading) ?? branch;

      const headerCells = $(table)
        .find('tr')
        .first()
        .find('th')
        .map((__, th) => $(th).text().trim().toLowerCase())
        .get();

      const nameCol = headerCells.findIndex((h) =>
        /(aircraft|name|model|equipment|vehicle|vessel|ship|class|system|weapon)/.test(h)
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

      let lastRowImage: string | undefined;

      $(table)
        .find('tr')
        .slice(1)
        .each((__, tr) => {
          if (rows.length >= MAX_ROWS_PER_PAGE) return false;

          const cells = $(tr).find('td, th');
          if (cells.length < 2) return;

          const nameIdx =
            nameCol >= 0 && nameCol < cells.length ? nameCol : 0;
          const nameCell = $(cells[nameIdx]);
          const wikiTitle = nameCell.find('a').first().attr('title')?.trim();
          const rawName = (() => {
            const links = nameCell
              .find('a')
              .map((___, a) => $(a).text().trim())
              .get()
              .filter(Boolean);
            const text = links.length > 1 ? links.join(' ') : nameCell.text();
            return cleanText(text).replace(/\(.*?\)/g, '').trim();
          })();

          if (
            !rawName ||
            rawName.length < 2 ||
            rawName.length > 65 ||
            /^\d+$/.test(rawName) ||
            EXCLUDED_NAME_PATTERN.test(rawName) ||
            /^(total|notes?|image|name|model|unknown|various|n\/a|see also)/i.test(rawName)
          ) {
            return;
          }

          const key = `${tableBranch}:${rawName.toLowerCase()}`;
          if (seen.has(key)) return;
          seen.add(key);

          const rowImages = $(tr)
            .find('img')
            .map((___, img) => $(img).attr('src') ?? '')
            .get()
            .filter(
              (src) =>
                src &&
                !/(Flag_of|Roundel|Emblem|COA|Coat_of_arms|Icon|Blank|Symbol)/i.test(src)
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
                `${tableBranch} System`
              : `${tableBranch} System`;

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
      (await categoryPages(countryName)).filter((title) =>
        /list of|equipment|ships|aircraft|armed forces/i.test(title)
      )
    );

    // Complement with positively-verified branch searches when thin.
    if (pages.size < 2) {
      for (const search of BRANCH_SEARCHES) {
        const candidates = await searchPages(search.query(countryName), 5);
        const page = candidates.find((title) =>
          isTitleAboutCountry(title, countryId, countryName)
        );
        if (page) pages.add(page);
      }
    }

    for (const page of [...pages].slice(0, 4)) targets.push({ page });
  }

  const results: WikiEquipmentRow[] = [];
  for (const target of targets.slice(0, 4)) {
    try {
      const html = await fetchParsedHtml(target.page);
      if (!html) continue;
      results.push(
        ...parseTables(html, target.branch ?? branchForPage(target.page), target.page)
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
