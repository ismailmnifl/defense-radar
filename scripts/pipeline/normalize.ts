/**
 * Equipment canonicalization: the same platform operated by several countries
 * must resolve to one shared equipment id.
 */

import type {
  EquipmentCategory,
  MilitaryBranch,
} from '../../src/types/defense';

const AIRCRAFT_DESIGNATION =
  /\b(?:f|fa|f\/a|a|av|ea|ef|e|p|ep|ec|c|kc|rc|v|hv|uh|ah|ch|mh|sh|th|vh|oh|mq|rq|b|ac|uc|yf|xf)-\d{1,3}[a-z]?\b/i;

/**
 * True for things that fly - including aircraft operated by a navy.
 * `context` can be the section heading or source page ("List of ... aircraft").
 * Carriers are explicitly excluded ("aircraft carrier" is a ship).
 */
export function looksLikeAircraft(
  name: string,
  text: string,
  context = ''
): boolean {
  if (/(aircraft carrier|helicopter carrier)/i.test(text)) return false;
  if (AIRCRAFT_DESIGNATION.test(name)) return true;
  if (
    /(aircraft|airplane|helicopter|rotorcraft|tiltrotor|\buav\b|\buas\b|\bdrone\b)/i.test(
      text
    )
  ) {
    return true;
  }
  // Rows from an aircraft list are aviation even when they only say "Navy".
  return /(military aircraft|list of .*aircraft|air force|aviation)/i.test(
    context.replace(/_/g, ' ')
  );
}

/** Guess a broad equipment category from the name/role/section text. */
export function classifyEquipmentCategory(
  name: string,
  role: string,
  branch: MilitaryBranch,
  section = '',
  sourcePage = ''
): EquipmentCategory {
  const text = `${name} ${role}`.toLowerCase();
  const sectionLower = section.toLowerCase();
  const isVehicleOrHeavy =
    /(vehicle|carrier|\btank\b|\bifv\b|\bapc\b|\bmrap\b|self-propelled|tracked|wheeled|armoured car|truck|\bship\b|\bvessel\b|\bboat\b|submarine|aircraft|helicopter|howitzer)/.test(
      text
    );

  // Portable air defense (Stinger, Igla, Mistral, Starstreak, Piorun, etc.)
  if (
    /(manpads|portable air defen[cs]e|\bstinger\b|\bigla\b|\bstrela\b|\bmistral\b|\bstarstreak\b|\bpiorun\b|\bgrom\b|\brbs 70\b|\bverba\b|\bchiron\b|\bqw-\d|\bfn-6\b)/.test(
      text
    ) &&
    !isVehicleOrHeavy
  )
    return 'MANPADS';

  // A section heading from the source list is the strongest signal: gear in
  // "Small arms" or "Infantry equipment" is never a vehicle.
  if (
    /(small arms|infantry (equipment|weapons)|personal equipment|individual equipment|optics|protective equipment|camouflage|uniforms?|clothing|apparel|personal gear|pistols?|rifles?|machine guns?|shotguns?|grenades?|anti-tank weapons?)/.test(
      sectionLower
    ) &&
    !/(vehicle|armou?r|artillery|aircraft|helicopter|naval|ship|self-propelled)/.test(
      sectionLower
    )
  )
    return 'Small Arms';

  if (
    /(rifle|carbine|machine gun|submachine|pistol|revolver|sidearm|handgun|shotgun|grenade|sniper|anti-materiel|rocket launcher|\brpg\b|optic|sight|scope|red dot|holographic|eotech|aimpoint|trijicon|leupold|\bacog\b|night vision|\bnvg\b|\bpvs-|helmet|gallet|camouflage|webbing|holster|bayonet|binocular|goggles?|\bmich\b|pasgt|ops-core|\botv\b|\bspc\b|body armor|plate carrier|suppressor|rangefinder)/.test(
      text
    )
  )
    return 'Small Arms';

  if (
    /(anti-tank missile|\batgm\b|recoilless|mortar)/.test(text) &&
    !isVehicleOrHeavy
  )
    return 'Anti-Tank & Missiles';

  // Aircraft stay aviation even when a navy operates them (F-16, C-2A, P-8A...),
  // and munitions are not hulls either - unless the wording is about a ship
  // ("guided missile destroyer", "missile boat").
  const aircraftish = looksLikeAircraft(name, text, `${section} ${sourcePage}`);
  // "anti-ship missile" is a munition; "missile boat" is a hull.
  const hullText = text.replace(/anti-ship|anti-submarine/g, '');
  const shipish =
    /destroyer|cruiser|frigate|corvette|carrier|submarine|warship|\bship\b|vessel|\bboat\b|patrol/.test(
      hullText
    );
  const munitionsish =
    !shipish &&
    /\bmissile\b|\bbomb\b|\bgbu-\d|\bjdam\b|paveway|\bmk[\s-]?8\d\b|\bblu-\d|\btorpedo\b/.test(
      text
    );

  // Naval subcategories
  if (branch === 'Navy' && !aircraftish) {
    if (
      /(aircraft carrier|helicopter carrier|amphibious assault|\blhd\b|\blha\b|queen elizabeth|nimitz|gerald r\. ford|charles de gaulle|liaoning|shandong|fujian|vikrant|vikramaditya|cavour|kuznetsov|anadolu|juan carlos|izumo)/.test(
        text
      )
    )
      return 'Aircraft Carriers';
    if (
      /(submarine|\bssn\b|\bssbn\b|\bssk\b|\bu-boat|\bkilo\b|virginia|los angeles|astute|vanguard|barracuda|scorpène|type 212|type 214|type 209|dolphin|oyashio|soryu|taigei|borei|yasen)/.test(
        text
      )
    )
      return 'Submarines';
    if (
      /(destroyer|cruiser|\bddg\b|\bcg\b|arleigh burke|type 055|type 052|type 45|hobart|sejong|atago|maya|kongo|zumwalt|kirov|slava)/.test(
        text
      )
    )
      return 'Destroyers & Cruisers';
    if (
      /(frigate|corvette|\bffg\b|\bffm\b|fremm|mogami|type 23|type 26|horizon|brandenburg|sachsen|baden-württemberg|ivar huitfeldt|fridtjof|visby|braunschweig|hamina|admiral gorshkov)/.test(
        text
      )
    )
      return 'Frigates & Corvettes';
    // Munitions carried by ships continue to the missile/bomb rules below.
    if (!munitionsish) return 'Patrol & Support Ships';
  }

  // Air Force / Aviation subcategories
  if (
    /(helicopter|rotorcraft|apache|black hawk|chinook|osprey|seahawk|cobra|hind|nh90|nh-90|tiger|ec135|ec145|h135|h145|aw101|aw139|aw149|cougar|super puma|caracal|wildcat|merlin|sea king|alouette|gazelle|\bmi-\d|\buh-\d|\bah-\d|\bch-\d|\bsh-\d|\bka-\d)/.test(
      text
    )
  )
    return 'Helicopters';

  if (
    /(drone|\buav\b|\buas\b|\bucav\b|unmanned aerial|loitering munition|bayraktar|predator|reaper|global hawk|heron|hermes|orbiter|switchblade|shahed|lancet|scaneagle)/.test(
      text
    )
  )
    return 'Drones & UAVs';

  // Air defense & missiles
  if (
    /(air defen[cs]e|\bsam\b|surface-to-air|anti-aircraft|\baa gun\b|flak|ciws|shorad|patriot|s-300|s-400|nasams|iris-t|samp\/t|iron dome|thaad|\bbuk\b|\btor\b|pantsir)/.test(
      text
    )
  )
    return 'Air Defense';

  // Munitions: kept separate from the platforms that carry them.
  if (
    /\bbomb\b|guided bomb|gravity bomb|cluster munition|\bjdam\b|paveway|\bgbu-\d|\bmk[\s-]?8\d\b|\bblu-\d/.test(
      text
    )
  )
    return 'Bombs';

  if (
    !aircraftish &&
    /\bmissile\b|air-to-air|air-to-surface|anti-ship|cruise missile|ballistic missile|\baim-\d|\bagm-\d|\br-7\d\b|\bpl-\d|\bkh-\d|\btorpedo\b/.test(
      text
    )
  )
    return 'Missiles';

  if (/missile/.test(text)) return 'Anti-Tank & Missiles';

  // Aircraft subcategories
  if (
    /(bomber|ground attack|close air support|\bb-2\b|\bb-52\b|\bb-1b\b|\bb-21\b|tu-160|tu-95|tu-22|\bh-6\b|su-25|a-10)/.test(
      text
    )
  )
    return 'Bombers & Attack';

  if (
    /(transport aircraft|cargo aircraft|airlifter|aerial refueling|\btanker\b|c-130|c-17|\bc-5\b|a400m|kc-390|kc-135|kc-46|a330 mrtt|an-124|il-76|il-78|y-20|c-295|cn-235)/.test(
      text
    )
  )
    return 'Transport & Tankers';

  if (
    /(trainer|training aircraft|awacs|aew&c|early warning|reconnaissance|surveillance|maritime patrol|t-38|t-50|m-346|l-39|l-159|yak-130|pc-21|pc-7|pampa|super tucano|e-3|e-2|e-7|p-8|p-3)/.test(
      text
    )
  )
    return 'Trainers & Recon';

  // Aviation fallback by designation family: keeps navy aircraft (E-6B, C-2A,
  // P-8A...) out of ground categories when no specific rule matched.
  if (aircraftish) {
    const lowerName = name.toLowerCase();
    if (/\b(?:c|kc|vc)-\d/.test(lowerName)) return 'Transport & Tankers';
    if (/\b(?:h|ah|uh|ch|mh|sh|th|vh|oh)-\d/.test(lowerName))
      return 'Helicopters';
    if (/\b(?:e|p|ea|ep|ec|rc)-\d/.test(lowerName)) return 'Trainers & Recon';
    if (/\b(?:b|a)-\d/.test(lowerName)) return 'Bombers & Attack';
    if (/\b(?:f|fa|f\/a|av)-\d/.test(lowerName)) return 'Fighter Aircraft';
    return 'Trainers & Recon';
  }

  if (
    branch === 'Air Force' ||
    /(fighter|interceptor|multirole|f-35|f-16|f-15|f\/a-18|f-18|f-22|gripen|rafale|typhoon|eurofighter|mirage|su-\d|mig-\d|\bj-\d|jf-17|kf-21|tejas|kaan)/.test(
      text
    )
  )
    return 'Fighter Aircraft';

  // Ground Armor & Artillery
  if (
    /(main battle tank|\bmbt\b|abrams|leopard 2|leopard 1|challenger|leclerc|merkava|\bk2\b|t-90|t-80|t-72|t-64|t-55|type 99|type 10|ariete|altay|arjun)/.test(
      text
    ) &&
    !/(engineering|recovery|bridge|mine clearing)/.test(text)
  )
    return 'Main Battle Tanks';

  if (
    /(tank|armou?red|\bifv\b|\bapc\b|\bmrap\b|infantry fighting|personnel carrier)/.test(
      text
    )
  )
    return 'Armored Vehicles';

  if (/(artillery|howitzer|\bmlrs\b|rocket artillery|gun\b)/.test(text))
    return 'Artillery & MLRS';

  return 'Support & Logistics';
}

/** Map an equipment category to the service branch that operates it. */
export function branchForCategory(
  category: EquipmentCategory | undefined
): MilitaryBranch | null {
  if (!category) return null;
  if (
    category === 'Fighter Aircraft' ||
    category === 'Bombers & Attack' ||
    category === 'Transport & Tankers' ||
    category === 'Trainers & Recon' ||
    category === 'Helicopters' ||
    category === 'Drones & UAVs'
  )
    return 'Air Force';
  if (
    category === 'Aircraft Carriers' ||
    category === 'Submarines' ||
    category === 'Destroyers & Cruisers' ||
    category === 'Frigates & Corvettes' ||
    category === 'Patrol & Support Ships'
  )
    return 'Navy';
  return null;
}

const NAVAL_HULL_CATEGORIES = new Set<EquipmentCategory>([
  'Aircraft Carriers',
  'Submarines',
  'Destroyers & Cruisers',
  'Frigates & Corvettes',
  'Patrol & Support Ships',
]);

const AVIATION_CATEGORIES = new Set<EquipmentCategory>([
  'Fighter Aircraft',
  'Bombers & Attack',
  'Transport & Tankers',
  'Trainers & Recon',
  'Helicopters',
  'Drones & UAVs',
]);

const SHIP_PREFIX =
  /\b(?:uss|hms|hmcs|hdms|fs|ins|js|roks|cns|its|tcg|arc|brp|bap|arm|sps)\b/i;

/**
 * Second line of defense for scraped data: catches contradictions between
 * what a platform obviously is and the category it was filed under.
 */
export function verifyEquipmentCategory(
  name: string,
  role: string,
  category: EquipmentCategory
): { category: EquipmentCategory; reason: string } | null {
  const text = `${name} ${role}`;
  const aircraft = looksLikeAircraft(name, text.toLowerCase());

  if (aircraft && NAVAL_HULL_CATEGORIES.has(category)) {
    const corrected = classifyEquipmentCategory(name, role, 'Air Force');
    if (!NAVAL_HULL_CATEGORIES.has(corrected)) {
      return {
        category: corrected,
        reason: 'aircraft filed under a naval hull category',
      };
    }
  }

  if (
    !aircraft &&
    AVIATION_CATEGORIES.has(category) &&
    SHIP_PREFIX.test(name)
  ) {
    return {
      category: classifyEquipmentCategory(name, role, 'Navy'),
      reason: 'warship filed under an aviation category',
    };
  }

  return null;
}

/**
 * Best-effort combination of the quantity labels of rows that describe the
 * same platform (e.g. individual ships of one class).
 */
export function mergeQuantities(a: string, b: string): string {
  const firstNumber = (text: string): number | null => {
    const match = text.replace(/,/g, '').match(/\d+(?:\.\d+)?/);
    return match ? Number(match[0]) : null;
  };
  const na = firstNumber(a);
  const nb = firstNumber(b);
  if (na === null && nb === null) return '2 in service';
  return String((na ?? 1) + (nb ?? 1));
}

export function canonicalEquipmentKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/\b(class|series|variant|block)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function slugify(input: string, maxLength = 60): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, maxLength);
}

export function equipmentIdFromName(name: string): string {
  return `eq-${slugify(canonicalEquipmentKey(name)) || 'unknown'}`;
}

export function cleanText(input: string): string {
  return input
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
