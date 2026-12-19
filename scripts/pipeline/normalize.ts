/**
 * Equipment canonicalization: the same platform operated by several countries
 * must resolve to one shared equipment id.
 */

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
    .replace(/\[[0-9a-z]+\]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
