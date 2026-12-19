import * as cheerio from 'cheerio';
import { COUNTRY_REGISTRY } from '../../src/data/countryRegistry';
import { cleanText } from './normalize';
import { fetchParsedHtml } from './wikipedia';

/**
 * Budget & personnel from Wikipedia's SIPRI-based lists. The World Bank API
 * (also SIPRI-sourced) is currently returning HTTP 502, so these two tables
 * are the reliable fallback: one request each for all countries.
 */

const SPENDING_PAGE = 'List of countries with highest military expenditures';
const PERSONNEL_PAGE =
  'List of countries by number of military and paramilitary personnel';

export interface CountryStats {
  /** Latest reported spending; kept as a one-point history for the chart. */
  budgetHistory: { year: string; amountBillions: number }[];
  latestBudgetBillions: number | null;
  gdpShare: number | null;
  personnel: number | null;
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

function parseSpending(html: string): Map<
  string,
  { spending: number | null; gdpShare: number | null }
> {
  const $ = cheerio.load(html);
  const result = new Map<string, { spending: number | null; gdpShare: number | null }>();

  $('table').each((_, table) => {
    const headers = headerCells($, table);
    const countryCol = headers.findIndex((h) => h.includes('country'));
    const spendingCol = headers.findIndex(
      (h) => h.includes('spending') && h.includes('bn')
    );
    const gdpCol = headers.findIndex((h) => h.includes('% of gdp'));
    if (countryCol === -1 || spendingCol === -1) return;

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

export async function fetchCountryStats(): Promise<Record<string, CountryStats>> {
  const [spendingHtml, personnelHtml] = [
    await fetchParsedHtml(SPENDING_PAGE),
    await fetchParsedHtml(PERSONNEL_PAGE),
  ];

  const spending = spendingHtml
    ? parseSpending(spendingHtml)
    : new Map<string, { spending: number | null; gdpShare: number | null }>();
  const personnel = personnelHtml
    ? parsePersonnel(personnelHtml)
    : new Map<string, number>();

  const stats: Record<string, CountryStats> = {};
  for (const country of COUNTRY_REGISTRY) {
    const budget = spending.get(country.id);
    const latest = budget?.spending ?? null;
    stats[country.id] = {
      budgetHistory:
        latest !== null
          ? [{ year: '2025', amountBillions: Number(latest.toFixed(1)) }]
          : [],
      latestBudgetBillions: latest,
      gdpShare: budget?.gdpShare ?? null,
      personnel: personnel.get(country.id) ?? null,
    };
  }
  return stats;
}
