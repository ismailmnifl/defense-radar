import { REGISTRY_BY_ID } from '../data/countryRegistry';
import type { ActiveTab } from '../types/defense';

const VALID_TABS: ActiveTab[] = [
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
export function parseHash(hash: string): {
  tab: ActiveTab;
  country?: string;
  section?: string;
} {
  const raw = hash.replace(/^#\/?/, '');
  const [tabPart, countryPart, sectionPart] = raw.split('/');
  const tab = (VALID_TABS as string[]).includes(tabPart ?? '')
    ? (tabPart as ActiveTab)
    : 'radar';
  const countryId = countryPart?.toLowerCase();
  const country =
    countryId && REGISTRY_BY_ID[countryId] ? countryId : undefined;
  return { tab, country, section: sectionPart || undefined };
}

/** URL-safe form of a dossier section ("In Talks" -> "in-talks"). */
export function sectionSlug(section: string): string {
  return section.trim().toLowerCase().replace(/\s+/g, '-');
}

/** Build the canonical hash for a view (country/section only where supported). */
export function buildHash(
  tab: ActiveTab,
  countryId?: string,
  section?: string
): string {
  if (tab === 'arsenal') {
    return `#/arsenal${section ? `/${section}` : ''}`;
  }
  if (tab !== 'countries') return `#/${tab}`;
  const countryPart = countryId ? `/${countryId}` : '';
  const sectionPart = section ? `/${sectionSlug(section)}` : '';
  return `#/${tab}${countryPart}${sectionPart}`;
}
