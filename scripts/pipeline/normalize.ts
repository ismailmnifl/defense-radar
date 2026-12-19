/**
 * Equipment canonicalization: the same platform operated by several countries
 * must resolve to one shared equipment id.
 */

import type { EquipmentCategory, MilitaryBranch } from '../../src/types/defense';

/** Guess a broad equipment category from the name/role text. */
export function classifyEquipmentCategory(
  name: string,
  role: string,
  branch: MilitaryBranch
): EquipmentCategory {
  const text = `${name} ${role}`.toLowerCase();
  if (
    /(rifle|machine gun|submachine|pistol|shotgun|grenade|sniper|manpads|rocket launcher|\brpg\b|anti-tank missile|mortar)/.test(
      text
    )
  )
    return 'Small Arms';
  if (branch === 'Navy') return 'Naval';
  if (
    /(helicopter|rotorcraft|apache|black hawk|chinook|osprey|seahawk|cobra|hind|\bmi-\d|\buh-\d|\bah-\d|\bch-\d|\bsh-\d|\bka-\d)/.test(
      text
    )
  )
    return 'Helicopters';
  if (/(drone|\buav\b|unmanned aerial)/.test(text)) return 'Drones';
  if (branch === 'Air Force') return 'Combat Aircraft';
  if (/(tank|armou?red|\bifv\b|\bapc\b|\bmrap\b|infantry fighting)/.test(text))
    return 'Armor';
  if (/(artillery|howitzer|\bmlrs\b|rocket artillery|gun\b)/.test(text))
    return 'Artillery';
  if (/(air defen[cs]e|\bsam\b|surface-to-air)/.test(text)) return 'Air Defense';
  if (/missile/.test(text)) return 'Missiles';
  return 'Support';
}

/** Map an equipment category to the service branch that operates it. */
export function branchForCategory(
  category: EquipmentCategory | undefined
): MilitaryBranch | null {
  if (!category) return null;
  if (
    category === 'Combat Aircraft' ||
    category === 'Helicopters' ||
    category === 'Drones'
  )
    return 'Air Force';
  if (category === 'Naval') return 'Navy';
  return null;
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
