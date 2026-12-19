import * as cheerio from 'cheerio';
import type { MilitaryBranch } from '../../src/types/defense';
import { cleanText } from './normalize';
import { USER_AGENT, WIKI_PAGE_OVERRIDES } from './sources';

export interface WikiEquipmentRow {
  name: string;
  branch: MilitaryBranch;
  role: string;
  origin: string;
  quantity: string;
  imageUrl?: string;
  page: string;
}

const WIKI_API = 'https://en.wikipedia.org/w/api.php';
const MAX_ROWS_PER_PAGE = 60;
const MIN_INTERVAL_MS = 1100;

/** Gear that is not a military platform/weapon - kept out of the catalog. */
const EXCLUDED_NAME_PATTERN =
  /(helmet|camouflage|uniform|boots?\b|vest\b|body armor|armor system|plate carrier|sights?\b|scope\b|red dot|binocular|goggles?\b|mask\b|patch\b|insignia|beret|badge|\bpvs-)/i;

let lastRequestAt = 0;

/** Sequential polite fetch: Wikipedia asks for <= 1 request/second. */
async function politeFetch(url: string): Promise<Response> {
  const wait = MIN_INTERVAL_MS - (Date.now() - lastRequestAt);
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastRequestAt = Date.now();
  return fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  });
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
  )}&prop=text&format=json&formatversion=2`;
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

/** Search one likely Wikipedia page per service branch. */
const BRANCH_SEARCHES: { branch: MilitaryBranch; query: (name: string) => string }[] = [
  { branch: 'Air Force', query: (name) => `${name} Air Force aircraft inventory` },
  { branch: 'Navy', query: (name) => `${name} Navy ships list` },
  { branch: 'Ground Troops', query: (name) => `${name} Army equipment list` },
];

function normalizeWikiThumb(src: string): string {
  let url = src.startsWith('//') ? `https:${src}` : src;
  if (url.startsWith('/')) url = `https://en.wikipedia.org${url}`;
  // Keep the parser's thumbnail width: requesting a different width can fail,
  // and drop the tracking query parameters.
  return url.split('?')[0];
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
    .slice(0, 8)
    .each((_, table) => {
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
          const rawName = cleanText($(cells[nameIdx]).text())
            .replace(/\(.*?\)/g, '')
            .trim();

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

          const key = `${branch}:${rawName.toLowerCase()}`;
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

          const origin =
            originCol >= 0 && originCol < cells.length
              ? cleanText($(cells[originCol]).text()).slice(0, 40) || 'Unknown'
              : 'Unknown';

          const role =
            typeCol >= 0 && typeCol < cells.length && typeCol !== nameIdx
              ? cleanText($(cells[typeCol]).text()).slice(0, 60) ||
                `${branch} System`
              : `${branch} System`;

          const qtyRaw =
            qtyCol >= 0 && qtyCol < cells.length
              ? cleanText($(cells[qtyCol]).text())
                  .slice(0, 30)
                  .replace(/[^a-z0-9)]+$/i, '')
              : '';

          rows.push({
            name: rawName,
            branch,
            role,
            origin,
            quantity: qtyRaw && /\d/.test(qtyRaw) ? qtyRaw : 'In Service',
            imageUrl: imgSrc ? normalizeWikiThumb(imgSrc) : undefined,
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
    for (const search of BRANCH_SEARCHES) {
      const [page] = await searchPages(search.query(countryName), 1);
      if (page) targets.push({ page, branch: search.branch });
    }
  }

  const results: WikiEquipmentRow[] = [];
  for (const target of targets.slice(0, 4)) {
    const html = await fetchParsedHtml(target.page);
    if (!html) continue;
    results.push(
      ...parseTables(html, target.branch ?? branchForPage(target.page), target.page)
    );
  }
  return results;
}
