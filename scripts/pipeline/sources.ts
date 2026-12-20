import type { MilitaryBranch } from '../../src/types/defense';

/** Identify ourselves to Wikipedia/World Bank as required by their API terms. */
export const USER_AGENT =
  'AegisDefenseRadar/1.0 (https://github.com/ismailmnifl/defense-radar; contact: ismailmnifil@gmail.com)';

export interface RssFeed {
  name: string;
  url: string;
  tier:
    'Tier 1 · Official/Sat' | 'Tier 2 · Defense Press' | 'Tier 3 · OSINT Rumor';
}

export const RSS_FEEDS: RssFeed[] = [
  {
    name: 'Breaking Defense',
    url: 'https://breakingdefense.com/feed/',
    tier: 'Tier 2 · Defense Press',
  },
  {
    name: 'Naval News',
    url: 'https://www.navalnews.com/feed/',
    tier: 'Tier 2 · Defense Press',
  },
  {
    name: 'The Defense Post',
    url: 'https://www.thedefensepost.com/feed/',
    tier: 'Tier 2 · Defense Press',
  },
  {
    name: 'Defense News',
    url: 'https://www.defensenews.com/arc/outboundfeeds/rss/',
    tier: 'Tier 2 · Defense Press',
  },
  {
    name: 'The War Zone',
    url: 'https://www.twz.com/feed',
    tier: 'Tier 2 · Defense Press',
  },
];

/** Major defense manufacturers, used to attribute news items. */
export const DEFENSE_COMPANIES = [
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
  'Airbus',
  'Leonardo',
  'Elbit',
  'Saab',
];

/**
 * Known-good Wikipedia pages for the hand-curated countries. Other countries
 * are discovered through the Wikipedia search API.
 */
export const WIKI_PAGE_OVERRIDES: Record<
  string,
  { branch: MilitaryBranch; page: string }[]
> = {
  isr: [
    { branch: 'Air Force', page: 'List_of_aircraft_of_the_Israeli_Air_Force' },
    { branch: 'Navy', page: 'List_of_ships_of_the_Israeli_Navy' },
    {
      branch: 'Ground Troops',
      page: 'List_of_equipment_of_the_Israel_Defense_Forces',
    },
  ],
  mar: [
    { branch: 'Air Force', page: 'Royal_Moroccan_Air_Force' },
    {
      branch: 'Ground Troops',
      page: 'List_of_equipment_of_the_Royal_Moroccan_Army',
    },
    { branch: 'Navy', page: 'Royal_Moroccan_Navy' },
  ],
  usa: [
    {
      branch: 'Air Force',
      page: 'List_of_active_United_States_military_aircraft',
    },
    {
      branch: 'Ground Troops',
      page: 'List_of_equipment_of_the_United_States_Army',
    },
    { branch: 'Navy', page: 'List_of_current_ships_of_the_United_States_Navy' },
    {
      branch: 'Navy',
      page: 'List_of_vehicles_of_the_United_States_Marine_Corps',
    },
  ],
  chn: [
    {
      branch: 'Air Force',
      page: "List_of_active_People's_Liberation_Army_aircraft",
    },
    {
      branch: 'Ground Troops',
      page: "List_of_equipment_of_the_People's_Liberation_Army_Ground_Force",
    },
    {
      branch: 'Navy',
      page: "List_of_ships_of_the_People's_Liberation_Army_Navy",
    },
  ],
  fra: [
    { branch: 'Air Force', page: 'List_of_active_French_military_aircraft' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_French_Army' },
    { branch: 'Navy', page: 'List_of_active_French_Navy_ships' },
  ],
  gbr: [
    {
      branch: 'Air Force',
      page: 'List_of_active_United_Kingdom_military_aircraft',
    },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_British_Army' },
    { branch: 'Navy', page: 'List_of_active_Royal_Navy_ships' },
  ],
  deu: [
    { branch: 'Air Force', page: 'German_Air_Force' },
    {
      branch: 'Ground Troops',
      page: 'List_of_modern_equipment_of_the_German_Army',
    },
    { branch: 'Navy', page: 'List_of_active_German_Navy_ships' },
  ],
  jpn: [
    { branch: 'Air Force', page: 'List_of_active_Japanese_military_aircraft' },
    {
      branch: 'Ground Troops',
      page: 'List_of_equipment_of_the_Japan_Ground_Self-Defense_Force',
    },
    {
      branch: 'Navy',
      page: 'List_of_active_Japan_Maritime_Self-Defense_Force_ships',
    },
  ],
  pol: [
    { branch: 'Air Force', page: 'Polish_Air_Force' },
    {
      branch: 'Ground Troops',
      page: 'List_of_equipment_of_the_Polish_Land_Forces',
    },
    { branch: 'Navy', page: 'List_of_ships_of_the_Polish_Navy' },
  ],
  kor: [
    { branch: 'Air Force', page: 'Republic_of_Korea_Air_Force' },
    {
      branch: 'Ground Troops',
      page: 'List_of_equipment_of_the_Republic_of_Korea_Army',
    },
    { branch: 'Navy', page: 'List_of_ships_of_the_Republic_of_Korea_Navy' },
  ],
  tur: [
    { branch: 'Air Force', page: 'List_of_active_Turkish_Air_Force_aircraft' },
    {
      branch: 'Ground Troops',
      page: 'List_of_equipment_of_the_Turkish_Land_Forces',
    },
    { branch: 'Navy', page: 'List_of_active_Turkish_Navy_ships' },
  ],
  fin: [
    { branch: 'Air Force', page: 'Finnish_Air_Force' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_Finnish_Army' },
    { branch: 'Navy', page: 'List_of_equipment_of_the_Finnish_Navy' },
  ],
  ind: [
    { branch: 'Air Force', page: 'List_of_active_Indian_military_aircraft' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_Indian_Army' },
    { branch: 'Navy', page: 'List_of_active_Indian_Navy_ships' },
  ],
  rus: [
    { branch: 'Air Force', page: 'List_of_active_Russian_military_aircraft' },
    {
      branch: 'Ground Troops',
      page: 'List_of_equipment_of_the_Russian_Ground_Forces',
    },
    { branch: 'Navy', page: 'List_of_active_Russian_Navy_ships' },
  ],
  ita: [
    { branch: 'Air Force', page: 'Italian_Air_Force' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_Italian_Army' },
    { branch: 'Navy', page: 'List_of_active_Italian_Navy_ships' },
  ],
  bra: [
    { branch: 'Air Force', page: 'List_of_active_Brazilian_military_aircraft' },
    {
      branch: 'Ground Troops',
      page: 'List_of_equipment_of_the_Brazilian_Army',
    },
    { branch: 'Navy', page: 'List_of_ships_of_the_Brazilian_Navy' },
  ],
  swe: [
    { branch: 'Air Force', page: 'List_of_military_aircraft_of_Sweden' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_Swedish_Army' },
    { branch: 'Navy', page: 'List_of_active_Swedish_Navy_ships' },
  ],
  che: [
    { branch: 'Air Force', page: 'List_of_aircraft_of_the_Swiss_Air_Force' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_Swiss_Army' },
  ],
  dnk: [
    { branch: 'Air Force', page: 'Royal_Danish_Air_Force' },
    {
      branch: 'Ground Troops',
      page: 'List_of_equipment_of_the_Royal_Danish_Army',
    },
    { branch: 'Navy', page: 'List_of_active_Royal_Danish_Navy_ships' },
  ],
  zaf: [
    { branch: 'Air Force', page: 'South_African_Air_Force' },
    {
      branch: 'Ground Troops',
      page: 'List_of_equipment_of_the_South_African_Army',
    },
    { branch: 'Navy', page: 'List_of_active_South_African_Navy_ships' },
  ],
  cze: [
    { branch: 'Air Force', page: 'Czech_Air_Force' },
    { branch: 'Ground Troops', page: 'Czech_Land_Forces' },
  ],
  mex: [
    { branch: 'Air Force', page: 'Mexican_Air_Force' },
    { branch: 'Ground Troops', page: 'Mexican_Army' },
    { branch: 'Navy', page: 'Mexican_Navy' },
  ],
  phl: [
    {
      branch: 'Air Force',
      page: 'List_of_equipment_of_the_Philippine_Air_Force',
    },
    {
      branch: 'Ground Troops',
      page: 'List_of_equipment_of_the_Philippine_Army',
    },
    { branch: 'Navy', page: 'List_of_equipment_of_the_Philippine_Navy' },
  ],
  rou: [
    { branch: 'Air Force', page: 'Romanian_Air_Force' },
    {
      branch: 'Ground Troops',
      page: 'List_of_equipment_of_the_Romanian_Armed_Forces',
    },
  ],
  mmr: [
    { branch: 'Air Force', page: 'Myanmar_Air_Force' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_Myanmar_Army' },
    { branch: 'Navy', page: 'List_of_equipment_of_the_Myanmar_Navy' },
  ],
};

/**
 * Extra lowercase terms used to attribute news items to a country. Country
 * names are always matched first, so avoid generic words ("korean").
 */
export const COUNTRY_MATCH_ALIASES: Record<string, string[]> = {
  usa: [
    'u.s.',
    'united states',
    'pentagon',
    'usaf',
    'us navy',
    'usmc',
    'american',
  ],
  rus: ['russian', 'moscow', 'kremlin'],
  chn: ['chinese', 'beijing', 'pla ', 'plan ', 'plaaf'],
  ind: ['indian army', 'indian navy', 'indian air force', 'new delhi', 'hal '],
  kor: ['south korean', 'seoul', 'hanwha', 'kai ', 'rotem'],
  fra: ['french', 'dassault', 'rafale', 'naval group'],
  jpn: ['japanese', 'tokyo', 'jsdf', 'jmsdf', 'mitsubishi'],
  gbr: ['british', 'royal navy', 'raf ', 'london', 'bae '],
  tur: ['turkish', 'ankara', 'baykar', 'tusas', 'aselsan'],
  ita: ['italian', 'rome', 'leonardo'],
  deu: ['german', 'berlin', 'bundeswehr', 'rheinmetall', 'knds'],
  isr: ['israeli', 'jerusalem', 'idf', 'elbit', 'iai '],
  irn: ['iranian', 'tehran', 'irgc'],
  ukr: ['ukrainian', 'kyiv', 'kiev'],
  pol: ['polish', 'warsaw'],
  mar: ['moroccan', 'rabat', 'royal moroccan'],
  egy: ['egyptian', 'cairo'],
  sau: ['saudi', 'riyadh'],
  dza: ['algerian', 'algiers'],
  pak: ['pakistani', 'islamabad'],
  idn: ['indonesian', 'jakarta'],
  bra: ['brazilian', 'brasilia', 'embraer'],
  esp: ['spanish', 'madrid', 'navantia'],
  aus: ['australian', 'canberra'],
  can: ['canadian', 'ottawa'],
  nld: ['dutch', 'the hague'],
  grc: ['greek', 'athens'],
  swe: ['swedish', 'stockholm', 'saab'],
  nor: ['norwegian', 'oslo', 'kongsberg'],
  fin: ['finnish', 'helsinki', 'patria'],
  che: ['swiss', 'bern'],
  sgp: ['singaporean', 'singapore'],
};

/**
 * Preferred "flagship" equipment for each country's hero banner. Matched
 * case-insensitively against catalogued equipment names; first match wins.
 * Countries without an entry fall back to a category-weighted heuristic.
 */
export const FLAGSHIP_MATCHERS: Record<string, RegExp[]> = {
  usa: [/f-35/i, /f-22/i, /ford/i],
  rus: [/su-57/i, /su-35/i, /su-27/i, /kirov/i, /borei/i, /t-90/i],
  chn: [/j-20/i, /type 055/i, /fujian/i],
  ind: [/rafale/i, /vikrant/i, /tejas/i, /brahmos/i, /arjun/i],
  kor: [/\bk2\b/i, /kf-21/i, /f-35/i, /sejong/i],
  jpn: [/mogami/i, /f-35/i, /izumo/i],
  fra: [/rafale/i, /charles de gaulle/i, /fremm/i],
  gbr: [/queen elizabeth/i, /f-35/i, /typhoon/i, /challenger/i],
  deu: [/leopard 2/i, /eurofighter/i, /f-35/i, /puma/i],
  ita: [/f-35/i, /cavour/i, /eurofighter/i, /fremm/i],
  tur: [/kaan/i, /kızılelma/i, /anadolu/i, /bayraktar/i, /(?<!q)f-16/i],
  bra: [/gripen/i, /kc-390/i, /scorpène/i],
  pak: [/jf-17/i, /j-10/i, /al-khalid/i],
  isr: [/f-35/i, /merkava/i, /iron dome/i],
  irn: [/f-14/i, /bavar/i, /s-300/i, /shahed/i],
  aus: [/f-35/i, /f\/a-18/i, /hobart/i, /abrams/i],
  esp: [/eurofighter/i, /juan carlos/i, /leopard 2/i],
  egy: [/rafale/i, /\bm1a1\b/i, /abrams/i, /ah-64/i, /mistral/i],
  ukr: [/(?<!q)f-16/i, /leopard 2/i, /himars/i, /patriot/i, /bayraktar/i],
  pol: [/f-35/i, /abrams/i, /\bk2\b/i, /himars/i, /(?<!q)f-16/i],
  twn: [/(?<!q)f-16/i, /mirage 2000/i, /ching-kuo/i, /kang ding/i],
  vnm: [/su-30/i, /t-90/i, /kilo/i],
  tha: [/gripen/i, /chakri/i, /vt-4/i],
  sau: [/f-15/i, /typhoon/i, /abrams/i, /patriot/i],
  swe: [/gripen/i, /visby/i, /archer/i],
  dza: [/su-30/i, /t-90/i, /kilo/i],
  can: [/f-35/i, /cf-18/i, /halifax/i, /leopard 2/i],
  sgp: [/f-15/i, /f-35/i, /leopard 2/i, /formidable/i],
  grc: [
    /rafale/i,
    /(?<!q)f-16/i,
    /fremm/i,
    /leopard 2/i,
    /mirage/i,
    /kimon/i,
    /m1117/i,
  ],
  prk: [/hwasong/i, /mig-29/i, /chonma/i],
  arg: [/(?<!q)f-16/i, /pampa/i, /\btam\b/i],
  nga: [/jf-17/i, /meko/i, /t-129/i],
  nld: [/f-35/i, /zeven/i, /patriot/i],
  mmr: [/su-30/i, /jf-17/i, /mig-29/i, /kilo/i],
  mex: [/f-5/i, /black hawk/i, /reformador/i],
  bgd: [/mig-29/i, /j-7/i, /yak-130/i],
  prt: [/(?<!q)f-16/i, /bartolomeu/i, /leopard 2/i],
  nor: [/f-35/i, /fridtjof/i, /leopard 2/i],
  zaf: [/gripen/i, /rooivalk/i, /meko/i, /olifant/i],
  phl: [/fa-50/i, /jose rizal/i, /black hawk/i],
  mys: [/su-30/i, /f\/a-18/i, /scorpène/i],
  col: [/kfir/i, /black hawk/i, /padilla/i],
  irq: [/(?<!q)f-16/i, /\bm1a1\b/i, /abrams/i, /t-90/i],
  dnk: [/f-35/i, /ivar huitfeldt/i, /leopard 2/i],
  che: [/f-35/i, /f\/a-18/i, /leopard 2/i],
  eth: [/su-27/i, /mig-29/i, /t-72/i],
  fin: [/f-35/i, /f\/a-18/i, /hornet/i, /leopard 2/i, /hamina/i],
  chl: [/(?<!q)f-16/i, /leopard 2/i, /scorpène/i],
  per: [/mig-29/i, /mirage 2000/i, /t-55/i],
  ven: [/su-30/i, /(?<!q)f-16/i, /t-72/i],
  rou: [/(?<!q)f-16/i, /abrams/i, /patriot/i, /himars/i],
  uzb: [/mig-29/i, /su-27/i, /t-72/i],
  are: [/rafale/i, /(?<!q)f-16/i, /leclerc/i, /patriot/i],
  cze: [/gripen/i, /f-35/i, /leopard 2/i, /l-159/i],
  mar: [/(?<!q)f-16/i, /abrams/i, /ah-64/i, /himars/i, /fremm/i],
};
