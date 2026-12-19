/**
 * Budget & personnel data from the World Bank open API.
 * Military expenditure indicators are sourced by the World Bank from SIPRI.
 */

const WB_API = 'https://api.worldbank.org/v2';
const DATE_RANGE = '2019:2024';

export interface WorldBankStats {
  /** Defense spending history, ascending by year, in USD billions. */
  budgetHistory: { year: string; amountBillions: number }[];
  latestBudgetUsd: number | null;
  gdpShare: number | null;
  personnel: number | null;
}

interface WorldBankRow {
  country: { id: string; value: string };
  date: string;
  value: number | null;
}

async function fetchIndicator(
  indicator: string,
  iso2Codes: string[]
): Promise<WorldBankRow[]> {
  const url = `${WB_API}/country/${iso2Codes.join(
    ';'
  )}/indicator/${indicator}?format=json&per_page=4000&date=${DATE_RANGE}`;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'AegisDefenseRadar/1.0' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as [unknown, WorldBankRow[] | null];
      return json[1] ?? [];
    } catch (error) {
      if (attempt === 3) {
        console.warn(`World Bank ${indicator} unavailable: ${(error as Error).message}`);
        return [];
      }
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }
  return [];
}

function latestByCountry(rows: WorldBankRow[]): Map<string, number> {
  const map = new Map<string, number>();
  const sorted = [...rows]
    .filter((row) => row.value !== null)
    .sort((a, b) => Number(a.date) - Number(b.date));
  for (const row of sorted) {
    map.set(row.country.id.toUpperCase(), row.value as number);
  }
  return map;
}

export async function fetchWorldBankStats(
  iso2Codes: string[]
): Promise<Record<string, WorldBankStats>> {
  const codes = iso2Codes.map((code) => code.toUpperCase());
  const [budgetRows, gdpRows, personnelRows] = await Promise.all([
    fetchIndicator('MS.MIL.XPND.CD', codes),
    fetchIndicator('MS.MIL.XPND.GD.ZS', codes),
    fetchIndicator('MS.MIL.TOTL.P1', codes),
  ]);

  const gdpLatest = latestByCountry(gdpRows);
  const personnelLatest = latestByCountry(personnelRows);

  const stats: Record<string, WorldBankStats> = {};
  for (const code of codes) {
    const history = budgetRows
      .filter((row) => row.country.id.toUpperCase() === code && row.value)
      .map((row) => ({
        year: row.date,
        amountBillions: Number((((row.value as number) / 1e9) * 10).toFixed(1)),
      }))
      .sort((a, b) => Number(a.year) - Number(b.year));

    stats[code] = {
      budgetHistory: history,
      latestBudgetUsd: history.length
        ? history[history.length - 1].amountBillions * 1e9
        : null,
      gdpShare: gdpLatest.get(code) ?? null,
      personnel: personnelLatest.get(code) ?? null,
    };
  }
  return stats;
}
