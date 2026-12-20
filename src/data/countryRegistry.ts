/**
 * Single source of truth for tracked countries.
 *
 * Ordering follows the Global Firepower 2026 ranking (gfpRank), which places
 * Morocco at #56 - the configured cutoff (maxRank). Add a country by adding a
 * row here; the switcher, map, search and stub dossiers pick it up automatically.
 */

export interface CountryRegistryEntry {
  /** Stable app id (3 letters), used across data files and URLs. */
  id: string;
  /** ISO 3166-1 alpha-2 code, used for flags and lookups. */
  iso2: string;
  /** Display name. */
  name: string;
  /** Name used by the world-atlas / Natural Earth topology. */
  mapName: string;
  /** Human readable region label. */
  region: string;
  /** Global Firepower 2026 rank. */
  gfpRank: number;
  /** Pinned to the front of the country switcher (home country). */
  pinned?: boolean;
}

/** Countries beyond this rank are hidden. 56 = Morocco is the last entry. */
export const MAX_TRACKED_RANK = 56;

export const COUNTRY_REGISTRY: CountryRegistryEntry[] = [
  {
    id: 'usa',
    iso2: 'US',
    name: 'United States',
    mapName: 'United States of America',
    region: 'North America',
    gfpRank: 1,
  },
  {
    id: 'rus',
    iso2: 'RU',
    name: 'Russia',
    mapName: 'Russia',
    region: 'Europe / Asia',
    gfpRank: 2,
  },
  {
    id: 'chn',
    iso2: 'CN',
    name: 'China',
    mapName: 'China',
    region: 'East Asia',
    gfpRank: 3,
  },
  {
    id: 'ind',
    iso2: 'IN',
    name: 'India',
    mapName: 'India',
    region: 'South Asia',
    gfpRank: 4,
  },
  {
    id: 'kor',
    iso2: 'KR',
    name: 'South Korea',
    mapName: 'South Korea',
    region: 'East Asia',
    gfpRank: 5,
  },
  {
    id: 'fra',
    iso2: 'FR',
    name: 'France',
    mapName: 'France',
    region: 'Western Europe',
    gfpRank: 6,
  },
  {
    id: 'jpn',
    iso2: 'JP',
    name: 'Japan',
    mapName: 'Japan',
    region: 'East Asia',
    gfpRank: 7,
  },
  {
    id: 'gbr',
    iso2: 'GB',
    name: 'United Kingdom',
    mapName: 'United Kingdom',
    region: 'Western Europe',
    gfpRank: 8,
  },
  {
    id: 'tur',
    iso2: 'TR',
    name: 'Türkiye',
    mapName: 'Turkey',
    region: 'Middle East / Europe',
    gfpRank: 9,
  },
  {
    id: 'ita',
    iso2: 'IT',
    name: 'Italy',
    mapName: 'Italy',
    region: 'Southern Europe',
    gfpRank: 10,
  },
  {
    id: 'bra',
    iso2: 'BR',
    name: 'Brazil',
    mapName: 'Brazil',
    region: 'South America',
    gfpRank: 11,
  },
  {
    id: 'deu',
    iso2: 'DE',
    name: 'Germany',
    mapName: 'Germany',
    region: 'Western Europe',
    gfpRank: 12,
  },
  {
    id: 'idn',
    iso2: 'ID',
    name: 'Indonesia',
    mapName: 'Indonesia',
    region: 'Southeast Asia',
    gfpRank: 13,
  },
  {
    id: 'pak',
    iso2: 'PK',
    name: 'Pakistan',
    mapName: 'Pakistan',
    region: 'South Asia',
    gfpRank: 14,
  },
  {
    id: 'isr',
    iso2: 'IL',
    name: 'Israel',
    mapName: 'Israel',
    region: 'Middle East',
    gfpRank: 15,
  },
  {
    id: 'irn',
    iso2: 'IR',
    name: 'Iran',
    mapName: 'Iran',
    region: 'Middle East',
    gfpRank: 16,
  },
  {
    id: 'aus',
    iso2: 'AU',
    name: 'Australia',
    mapName: 'Australia',
    region: 'Oceania',
    gfpRank: 17,
  },
  {
    id: 'esp',
    iso2: 'ES',
    name: 'Spain',
    mapName: 'Spain',
    region: 'Southern Europe',
    gfpRank: 18,
  },
  {
    id: 'egy',
    iso2: 'EG',
    name: 'Egypt',
    mapName: 'Egypt',
    region: 'North Africa',
    gfpRank: 19,
  },
  {
    id: 'ukr',
    iso2: 'UA',
    name: 'Ukraine',
    mapName: 'Ukraine',
    region: 'Eastern Europe',
    gfpRank: 20,
  },
  {
    id: 'pol',
    iso2: 'PL',
    name: 'Poland',
    mapName: 'Poland',
    region: 'Eastern Europe',
    gfpRank: 21,
  },
  {
    id: 'twn',
    iso2: 'TW',
    name: 'Taiwan',
    mapName: 'Taiwan',
    region: 'East Asia',
    gfpRank: 22,
  },
  {
    id: 'vnm',
    iso2: 'VN',
    name: 'Vietnam',
    mapName: 'Vietnam',
    region: 'Southeast Asia',
    gfpRank: 23,
  },
  {
    id: 'tha',
    iso2: 'TH',
    name: 'Thailand',
    mapName: 'Thailand',
    region: 'Southeast Asia',
    gfpRank: 24,
  },
  {
    id: 'sau',
    iso2: 'SA',
    name: 'Saudi Arabia',
    mapName: 'Saudi Arabia',
    region: 'Middle East',
    gfpRank: 25,
  },
  {
    id: 'swe',
    iso2: 'SE',
    name: 'Sweden',
    mapName: 'Sweden',
    region: 'Northern Europe',
    gfpRank: 26,
  },
  {
    id: 'dza',
    iso2: 'DZ',
    name: 'Algeria',
    mapName: 'Algeria',
    region: 'North Africa',
    gfpRank: 27,
  },
  {
    id: 'can',
    iso2: 'CA',
    name: 'Canada',
    mapName: 'Canada',
    region: 'North America',
    gfpRank: 28,
  },
  {
    id: 'sgp',
    iso2: 'SG',
    name: 'Singapore',
    mapName: 'Singapore',
    region: 'Southeast Asia',
    gfpRank: 29,
  },
  {
    id: 'grc',
    iso2: 'GR',
    name: 'Greece',
    mapName: 'Greece',
    region: 'Southern Europe',
    gfpRank: 30,
  },
  {
    id: 'prk',
    iso2: 'KP',
    name: 'North Korea',
    mapName: 'North Korea',
    region: 'East Asia',
    gfpRank: 31,
  },
  {
    id: 'arg',
    iso2: 'AR',
    name: 'Argentina',
    mapName: 'Argentina',
    region: 'South America',
    gfpRank: 32,
  },
  {
    id: 'nga',
    iso2: 'NG',
    name: 'Nigeria',
    mapName: 'Nigeria',
    region: 'West Africa',
    gfpRank: 33,
  },
  {
    id: 'nld',
    iso2: 'NL',
    name: 'Netherlands',
    mapName: 'Netherlands',
    region: 'Western Europe',
    gfpRank: 34,
  },
  {
    id: 'mmr',
    iso2: 'MM',
    name: 'Myanmar',
    mapName: 'Myanmar',
    region: 'Southeast Asia',
    gfpRank: 35,
  },
  {
    id: 'mex',
    iso2: 'MX',
    name: 'Mexico',
    mapName: 'Mexico',
    region: 'North America',
    gfpRank: 36,
  },
  {
    id: 'bgd',
    iso2: 'BD',
    name: 'Bangladesh',
    mapName: 'Bangladesh',
    region: 'South Asia',
    gfpRank: 37,
  },
  {
    id: 'prt',
    iso2: 'PT',
    name: 'Portugal',
    mapName: 'Portugal',
    region: 'Southern Europe',
    gfpRank: 38,
  },
  {
    id: 'nor',
    iso2: 'NO',
    name: 'Norway',
    mapName: 'Norway',
    region: 'Northern Europe',
    gfpRank: 39,
  },
  {
    id: 'zaf',
    iso2: 'ZA',
    name: 'South Africa',
    mapName: 'South Africa',
    region: 'Southern Africa',
    gfpRank: 40,
  },
  {
    id: 'phl',
    iso2: 'PH',
    name: 'Philippines',
    mapName: 'Philippines',
    region: 'Southeast Asia',
    gfpRank: 41,
  },
  {
    id: 'mys',
    iso2: 'MY',
    name: 'Malaysia',
    mapName: 'Malaysia',
    region: 'Southeast Asia',
    gfpRank: 42,
  },
  {
    id: 'col',
    iso2: 'CO',
    name: 'Colombia',
    mapName: 'Colombia',
    region: 'South America',
    gfpRank: 43,
  },
  {
    id: 'irq',
    iso2: 'IQ',
    name: 'Iraq',
    mapName: 'Iraq',
    region: 'Middle East',
    gfpRank: 44,
  },
  {
    id: 'dnk',
    iso2: 'DK',
    name: 'Denmark',
    mapName: 'Denmark',
    region: 'Northern Europe',
    gfpRank: 45,
  },
  {
    id: 'che',
    iso2: 'CH',
    name: 'Switzerland',
    mapName: 'Switzerland',
    region: 'Central Europe',
    gfpRank: 46,
  },
  {
    id: 'eth',
    iso2: 'ET',
    name: 'Ethiopia',
    mapName: 'Ethiopia',
    region: 'East Africa',
    gfpRank: 47,
  },
  {
    id: 'fin',
    iso2: 'FI',
    name: 'Finland',
    mapName: 'Finland',
    region: 'Northern Europe',
    gfpRank: 48,
  },
  {
    id: 'chl',
    iso2: 'CL',
    name: 'Chile',
    mapName: 'Chile',
    region: 'South America',
    gfpRank: 49,
  },
  {
    id: 'per',
    iso2: 'PE',
    name: 'Peru',
    mapName: 'Peru',
    region: 'South America',
    gfpRank: 50,
  },
  {
    id: 'ven',
    iso2: 'VE',
    name: 'Venezuela',
    mapName: 'Venezuela',
    region: 'South America',
    gfpRank: 51,
  },
  {
    id: 'rou',
    iso2: 'RO',
    name: 'Romania',
    mapName: 'Romania',
    region: 'Eastern Europe',
    gfpRank: 52,
  },
  {
    id: 'uzb',
    iso2: 'UZ',
    name: 'Uzbekistan',
    mapName: 'Uzbekistan',
    region: 'Central Asia',
    gfpRank: 53,
  },
  {
    id: 'are',
    iso2: 'AE',
    name: 'United Arab Emirates',
    mapName: 'United Arab Emirates',
    region: 'Middle East',
    gfpRank: 54,
  },
  {
    id: 'cze',
    iso2: 'CZ',
    name: 'Czechia',
    mapName: 'Czechia',
    region: 'Central Europe',
    gfpRank: 55,
  },
  {
    id: 'mar',
    iso2: 'MA',
    name: 'Morocco',
    mapName: 'Morocco',
    region: 'North Africa',
    gfpRank: 56,
    pinned: true,
  },
];

export const TRACKED_COUNTRIES: CountryRegistryEntry[] =
  COUNTRY_REGISTRY.filter((entry) => entry.gfpRank <= MAX_TRACKED_RANK);

export const REGISTRY_BY_ID: Record<string, CountryRegistryEntry> =
  Object.fromEntries(COUNTRY_REGISTRY.map((entry) => [entry.id, entry]));

export const REGISTRY_BY_MAP_NAME: Record<string, CountryRegistryEntry> =
  Object.fromEntries(
    COUNTRY_REGISTRY.map((entry) => [entry.mapName.toLowerCase(), entry])
  );

/** Convert an ISO alpha-2 code to its flag emoji (works on macOS/Linux/Android). */
export function flagEmoji(iso2: string): string {
  return iso2
    .toUpperCase()
    .replace(/./g, (char) => String.fromCodePoint(127397 + char.charCodeAt(0)));
}
