import type {
  Equipment,
  EquipmentCategory,
  MilitaryBranch,
} from '../types/defense';

export type ArsenalGroup = MilitaryBranch | 'Small Arms' | 'Ammunition';

export const CATEGORY_PRIORITY: Record<EquipmentCategory, number> = {
  'Fighter Aircraft': 100,
  'Aircraft Carriers': 99,
  Submarines: 97,
  'Bombers & Attack': 96,
  'Destroyers & Cruisers': 95,
  'Frigates & Corvettes': 92,
  'Main Battle Tanks': 90,
  'Air Defense': 88,
  'Patrol & Support Ships': 84,
  'Transport & Tankers': 82,
  'Anti-Tank & Missiles': 80,
  'Trainers & Recon': 78,
  Helicopters: 75,
  'Armored Vehicles': 74,
  'Drones & UAVs': 72,
  'Artillery & MLRS': 70,
  MANPADS: 66,
  Missiles: 69,
  Bombs: 65,
  'Support & Logistics': 25,
  'Small Arms': 10,
};

const AIR_CATEGORIES = new Set<EquipmentCategory>([
  'Fighter Aircraft',
  'Bombers & Attack',
  'Transport & Tankers',
  'Trainers & Recon',
  'Helicopters',
  'Drones & UAVs',
]);

const NAVY_CATEGORIES = new Set<EquipmentCategory>([
  'Aircraft Carriers',
  'Submarines',
  'Destroyers & Cruisers',
  'Frigates & Corvettes',
  'Patrol & Support Ships',
]);

export function groupForEquipment(
  category: EquipmentCategory | undefined,
  fallbackBranch: MilitaryBranch
): ArsenalGroup {
  if (category === 'Small Arms') return 'Small Arms';
  if (category === 'Missiles' || category === 'Bombs') return 'Ammunition';
  if (category && AIR_CATEGORIES.has(category)) return 'Air Force';
  if (category && NAVY_CATEGORIES.has(category)) return 'Navy';
  return fallbackBranch;
}

export function equipmentPriority(
  eq: Pick<Equipment, 'name' | 'category' | 'ratings' | 'imageUrl'>
): number {
  const catScore = eq.category ? (CATEGORY_PRIORITY[eq.category] ?? 40) : 40;
  const flagshipBonus =
    /(f-35|f-22|su-57|su-35|su-30|su-27|j-20|rafale|typhoon|eurofighter|f-15|f-16|f\/a-18|gripen|carrier|destroyer|frigate|submarine|corvette|abrams|leopard|\bk2\b|t-90|s-400|s-300|patriot|himars)/i.test(
      eq.name
    )
      ? 30
      : 0;
  const ratedBonus = eq.ratings.overall > 0 ? 15 : 0;
  const imageBonus = eq.imageUrl ? 5 : 0;
  return catScore + flagshipBonus + ratedBonus + imageBonus;
}
