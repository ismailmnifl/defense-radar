import type { MilitaryBranch } from '../../src/types/defense';

/** Identify ourselves to Wikipedia/World Bank as required by their API terms. */
export const USER_AGENT =
  'AegisDefenseRadar/1.0 (https://github.com/ismailmnifl/defense-radar; contact: ismailmnifil@gmail.com)';

export interface RssFeed {
  name: string;
  url: string;
  tier: 'Tier 1 · Official/Sat' | 'Tier 2 · Defense Press' | 'Tier 3 · OSINT Rumor';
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
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_Israel_Defense_Forces' },
  ],
  mar: [
    { branch: 'Air Force', page: 'Royal_Moroccan_Air_Force' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_Royal_Moroccan_Army' },
    { branch: 'Navy', page: 'Royal_Moroccan_Navy' },
  ],
  usa: [
    { branch: 'Air Force', page: 'List_of_active_United_States_military_aircraft' },
    { branch: 'Ground Troops', page: 'List_of_equipment_of_the_United_States_Army' },
    { branch: 'Navy', page: 'List_of_current_ships_of_the_United_States_Navy' },
    { branch: 'Navy', page: 'List_of_vehicles_of_the_United_States_Marine_Corps' },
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

/**
 * Extra lowercase terms used to attribute news items to a country. Country
 * names are always matched first, so avoid generic words ("korean").
 */
export const COUNTRY_MATCH_ALIASES: Record<string, string[]> = {
  usa: ['u.s.', 'united states', 'pentagon', 'usaf', 'us navy', 'usmc', 'american'],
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
export const FLAGSHIP_MATCHERS: Record<string, RegExp> = {
  usa: /f-35|f-22/i,
  rus: /su-57/i,
  chn: /j-20/i,
  ind: /brahmos|arjun|vikrant|tejas/i,
  kor: /k2 black|kdx|sejong|kf-21/i,
  jpn: /mogami/i,
  fra: /rafale/i,
  gbr: /queen elizabeth|f-35|challenger 3|tempest/i,
  deu: /leopard 2|eurofighter/i,
  ita: /cavour|fremm|f-35/i,
  tur: /kaan|anadolu|bayraktar/i,
  bra: /gripen|kc-390/i,
  pak: /jf-17|al-khalid/i,
  isr: /merkava|iron dome|f-35/i,
  irn: /s-300|bavar|shahed/i,
  aus: /collins|hunter|f-35/i,
  esp: /juan carlos|ef-2000|s-80/i,
  egy: /rafale|apache|m1/i,
  ukr: /bayraktar|himars|patriot/i,
  pol: /abrams|k2|f-35|himars/i,
  twn: /f-16|chiang|kang ding/i,
  vnm: /su-30|t-90|kiloclass/i,
  tha: /gripen|vt-4|chakri/i,
  sau: /f-15|typhoon|abrams|patriot/i,
  swe: /gripen|archer|visby/i,
  dza: /su-30|t-90|kiloclass/i,
  can: /f-35|halifax|leopard/i,
  sgp: /f-15|leopard|endurance/i,
  grc: /rafale|fremm|f-16/i,
  prk: /hwasong|north korean/i,
  arg: /f-16|pampa|tam/i,
  nga: /jf-17|meko|t-129/i,
  nld: /f-35|zeven|walrus/i,
  mmr: /su-30|mig-29/i,
  mex: /f-16|t-6|black hawk/i,
  bgd: /j-10|yak|ming/i,
  prt: /f-16|bartolomeu|viana/i,
  nor: /f-35|fridtjof|u212/i,
  zaf: /gripen|jas-39|challenger/i,
  phl: /f-16|fa-50|jose rizal/i,
  mys: /su-30|leeswijk/i,
  col: /kfir|arpias/i,
  irq: /f-16|t-50/i,
  dnk: /f-35|ivar huitfeldt/i,
  che: /f-35|f\/a-18/i,
  eth: /su-27|mig/i,
  fin: /f-35|hamina|patria/i,
  chl: /f-16|leopard/i,
  per: /mig-29|kilo/i,
  ven: /su-30|buk/i,
  rou: /f-16|patriot/i,
  uzb: /su-27|mig/i,
  are: /rafale|f-16|patriot/i,
  cze: /gripen|caesar|l-39/i,
  mar: /f-16|abrams|himars|fremm/i,
};
