import * as cheerio from 'cheerio';
import {
  COUNTRY_REGISTRY,
  type CountryRegistryEntry,
} from '../../src/data/countryRegistry';
import { cleanText } from './normalize';
import { fetchParsedHtml } from './wikipedia';
import { USER_AGENT } from './sources';

/**
 * Budget & personnel from Wikipedia's SIPRI-based lists, plus multi-year
 * military expenditure from the World Bank (also SIPRI-sourced) when it is
 * reachable. The Wikipedia tables remain the fallback for the latest year.
 */

const SPENDING_PAGE = 'List of countries with highest military expenditures';
const PERSONNEL_PAGE =
  'List of countries by number of military and paramilitary personnel';
const WORLD_BANK_API = 'https://api.worldbank.org/v2';
const MILITARY_EXPENDITURE_INDICATOR = 'MS.MIL.XPND.CD';

export interface CountryStats {
  /** Multi-year spending history (World Bank) with the latest SIPRI point. */
  budgetHistory: { year: string; amountBillions: number }[];
  latestBudgetBillions: number | null;
  gdpShare: number | null;
  personnel: number | null;
}

/** Small promise pool so 56 World Bank requests never run at once. */
async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (next < items.length) {
        const index = next;
        next += 1;
        results[index] = await fn(items[index]);
      }
    }
  );
  await Promise.all(workers);
  return results;
}

interface WorldBankRow {
  date: string;
  value: number | null;
}

/** Full military-expenditure history (current US$) for one country. */
async function fetchWorldBankBudgetHistory(
  iso2: string
): Promise<{ year: string; amountBillions: number }[]> {
  try {
    const res = await fetch(
      `${WORLD_BANK_API}/country/${iso2}/indicator/${MILITARY_EXPENDITURE_INDICATOR}?format=json&per_page=12&date=2016:2026`,
      { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as [unknown, WorldBankRow[] | null];
    const rows = Array.isArray(json) ? json[1] : null;
    if (!rows) return [];
    return rows
      .filter((row) => typeof row.value === 'number' && row.value > 0)
      .map((row) => ({
        year: row.date,
        amountBillions: Number(((row.value as number) / 1e9).toFixed(1)),
      }))
      .sort((a, b) => a.year.localeCompare(b.year));
  } catch {
    // Offline or rate-limited: the Wikipedia latest point still works.
    return [];
  }
}

const NAME_ALIASES: Record<string, string> = {
  'united states': 'usa',
  turkey: 'tur',
  'czech republic': 'cze',
  'united arab emirates': 'are',
  uae: 'are',
  'south korea': 'kor',
  'north korea': 'prk',
  russia: 'rus',
  vietnam: 'vnm',
  myanmar: 'mmr',
};

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function resolveCountryId(raw: string): string | null {
  const name = cleanText(raw)
    .toLowerCase()
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!name) return null;
  if (NAME_ALIASES[name]) return NAME_ALIASES[name];

  for (const country of COUNTRY_REGISTRY) {
    if (country.name.toLowerCase() === name) return country.id;
  }
  const longestFirst = [...COUNTRY_REGISTRY].sort(
    (a, b) => b.name.length - a.name.length
  );
  for (const country of longestFirst) {
    if (
      new RegExp(`\\b${escapeRegExp(country.name.toLowerCase())}\\b`).test(name)
    ) {
      return country.id;
    }
  }
  return null;
}

function parseNumber(text: string): number | null {
  if (!/\d/.test(text)) return null;
  const value = Number(text.replace(/[^0-9.]/g, ''));
  return Number.isFinite(value) ? value : null;
}

function headerCells($: cheerio.CheerioAPI, table: cheerio.Element): string[] {
  return $(table)
    .find('tr')
    .first()
    .find('th')
    .map((_, th) => $(th).text().trim().toLowerCase().replace(/\s+/g, ' '))
    .get();
}

function yearFromText(text: string): string | null {
  return text.match(/\b(19|20)\d{2}\b/)?.[0] ?? null;
}

interface SpendingRow {
  spending: number | null;
  gdpShare: number | null;
  year: string | null;
}

function parseSpending(html: string): Map<string, SpendingRow> {
  const $ = cheerio.load(html);
  const result = new Map<string, SpendingRow>();

  $('table').each((_, table) => {
    const headers = headerCells($, table);
    const countryCol = headers.findIndex((h) => h.includes('country'));
    const spendingCol = headers.findIndex(
      (h) => h.includes('spending') && h.includes('bn')
    );
    const gdpCol = headers.findIndex((h) => h.includes('% of gdp'));
    if (countryCol === -1 || spendingCol === -1) return;

    // The table header (or its section heading) usually names the SIPRI year.
    const year =
      headers.map(yearFromText).find(Boolean) ??
      yearFromText($(table).prevAll('h2, h3, h4').first().text()) ??
      null;

    $(table)
      .find('tr')
      .slice(1)
      .each((__, tr) => {
        const cells = $(tr).find('td');
        if (cells.length <= Math.max(countryCol, spendingCol)) return;

        const id = resolveCountryId($(cells[countryCol]).text());
        if (!id) return;

        const spending = parseNumber($(cells[spendingCol]).text());
        const gdpShare =
          gdpCol >= 0 && gdpCol < cells.length
            ? parseNumber($(cells[gdpCol]).text())
            : null;

        const previous = result.get(id);
        result.set(id, {
          spending: previous?.spending ?? spending,
          gdpShare: previous?.gdpShare ?? gdpShare,
          year: previous?.year ?? year,
        });
      });
  });

  return result;
}

function parsePersonnel(html: string): Map<string, number> {
  const $ = cheerio.load(html);
  const result = new Map<string, number>();

  $('table').each((_, table) => {
    const headers = headerCells($, table);
    const countryCol = headers.findIndex((h) => h.includes('country'));
    const activeCol = headers.findIndex((h) => h.startsWith('active'));
    if (countryCol === -1 || activeCol === -1) return;

    $(table)
      .find('tr')
      .slice(1)
      .each((__, tr) => {
        const cells = $(tr).find('td');
        if (cells.length <= Math.max(countryCol, activeCol)) return;
        const id = resolveCountryId($(cells[countryCol]).text());
        const active = parseNumber($(cells[activeCol]).text());
        if (id && active) result.set(id, active);
      });
  });

  return result;
}

export async function fetchCountryStats(
  countries: CountryRegistryEntry[] = COUNTRY_REGISTRY
): Promise<Record<string, CountryStats>> {
  const [spendingHtml, personnelHtml] = [
    await fetchParsedHtml(SPENDING_PAGE),
    await fetchParsedHtml(PERSONNEL_PAGE),
  ];

  const spending = spendingHtml
    ? parseSpending(spendingHtml)
    : new Map<string, SpendingRow>();
  const personnel = personnelHtml
    ? parsePersonnel(personnelHtml)
    : new Map<string, number>();

  // Real multi-year history (SIPRI values via the World Bank), fetched only
  // for the countries this run actually processes.
  const worldBankHistories = await mapWithConcurrency(
    countries,
    6,
    (country) => fetchWorldBankBudgetHistory(country.iso2)
  );

  const stats: Record<string, CountryStats> = {};
  countries.forEach((country, index) => {
    const budget = spending.get(country.id);
    const latest = budget?.spending ?? null;

    const byYear = new Map<string, number>();
    for (const point of worldBankHistories[index]) {
      byYear.set(point.year, point.amountBillions);
    }
    if (latest !== null) {
      const year = budget?.year ?? 'Latest';
      // Prefer the latest SIPRI point; an undated one only when the World
      // Bank gave us nothing.
      if (/^\d{4}$/.test(year) || byYear.size === 0) {
        byYear.set(year, Number(latest.toFixed(1)));
      }
    }

    const budgetHistory = [...byYear.entries()]
      .filter(([year]) => year === 'Latest' || /^\d{4}$/.test(year))
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-8)
      .map(([year, amountBillions]) => ({ year, amountBillions }));

    stats[country.id] = {
      budgetHistory,
      latestBudgetBillions:
        latest ?? budgetHistory.at(-1)?.amountBillions ?? null,
      gdpShare: budget?.gdpShare ?? null,
      personnel: personnel.get(country.id) ?? null,
    };
  });
  return stats;
}
