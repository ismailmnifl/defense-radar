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

export async function fetchCountryStats(): Promise<Record<string, CountryStats>> {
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

  const stats: Record<string, CountryStats> = {};
  for (const country of COUNTRY_REGISTRY) {
    const budget = spending.get(country.id);
    const latest = budget?.spending ?? null;
    stats[country.id] = {
      budgetHistory:
        latest !== null
          ? [{ year: budget?.year ?? 'Latest', amountBillions: Number(latest.toFixed(1)) }]
          : [],
      latestBudgetBillions: latest,
      gdpShare: budget?.gdpShare ?? null,
      personnel: personnel.get(country.id) ?? null,
    };
  }
  return stats;
}
