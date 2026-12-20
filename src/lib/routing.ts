import { REGISTRY_BY_ID } from '../data/countryRegistry';
import type { ActiveTab } from '../types/defense';

export const VALID_TABS: ActiveTab[] = [
  'radar',
  'map',
  'countries',
  'arsenal',
  'compare',
];

/**
 * Parse the hash route. Unknown tabs fall back to the radar and unknown
 * country ids are dropped, so invalid URLs can be normalized on mount.
 */
export function parseHash(hash: string): { tab: ActiveTab; country?: string } {
  const raw = hash.replace(/^#\/?/, '');
  const [tabPart, countryPart] = raw.split('/');
  const tab = (VALID_TABS as string[]).includes(tabPart)
    ? (tabPart as ActiveTab)
    : 'radar';
  const countryId = countryPart?.toLowerCase();
  const country =
    countryId && REGISTRY_BY_ID[countryId] ? countryId : undefined;
  return { tab, country };
}

/** Build the canonical hash for a view (country only matters on the countries tab). */
export function buildHash(tab: ActiveTab, countryId?: string): string {
  return `#/${tab}${tab === 'countries' && countryId ? `/${countryId}` : ''}`;
}
