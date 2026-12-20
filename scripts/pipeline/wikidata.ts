import { canonicalEquipmentKey } from './normalize';
import { USER_AGENT } from './sources';

/**
 * Image enrichment from Wikidata / Wikimedia Commons.
 *
 * For equipment without an image in the source table, look up the matching
 * Wikidata entity and use its P18 (image) claim through Commons'
 * Special:FilePath, which resolves to a real thumbnail of the licensed file.
 * Results are cached on disk so repeated runs only look up new names.
 */

const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';
const MIN_INTERVAL_MS = 1100;

let lastRequestAt = 0;

async function politeFetch(url: string): Promise<Response> {
  const wait = MIN_INTERVAL_MS - (Date.now() - lastRequestAt);
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastRequestAt = Date.now();
  return fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  });
}

export type ImageCache = Record<string, string | null>;

async function fetchCommonsImage(name: string): Promise<string | null> {
  try {
    const searchRes = await politeFetch(
      `${WIKIDATA_API}?action=wbsearchentities&search=${encodeURIComponent(
        name
      )}&language=en&limit=1&format=json`
    );
    if (!searchRes.ok) return null;
    const searchJson = (await searchRes.json()) as {
      search?: { id: string }[];
    };
    const entityId = searchJson.search?.[0]?.id;
    if (!entityId) return null;

    const claimsRes = await politeFetch(
      `${WIKIDATA_API}?action=wbgetclaims&entity=${entityId}&property=P18&format=json`
    );
    if (!claimsRes.ok) return null;
    const claimsJson = (await claimsRes.json()) as {
      claims?: {
        P18?: { mainsnak?: { datavalue?: { value?: string } } }[];
      };
    };
    const file = claimsJson.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
    if (!file) return null;

    return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(
      file
    )}?width=1280`;
  } catch {
    return null;
  }
}

export interface EnrichableEquipment {
  id: string;
  name: string;
  imageUrl: string | null;
}

export async function enrichMissingImages(
  entries: EnrichableEquipment[],
  previousCache: ImageCache,
  maxLookups: number
): Promise<{ images: Record<string, string>; cache: ImageCache }> {
  const cache: ImageCache = { ...previousCache };
  const images: Record<string, string> = {};
  let lookups = 0;

  for (const entry of entries) {
    if (entry.imageUrl) {
      images[entry.id] = entry.imageUrl;
      continue;
    }

    const key = canonicalEquipmentKey(entry.name);
    if (!key) continue;

    if (key in cache) {
      if (cache[key]) images[entry.id] = cache[key] as string;
      continue;
    }

    if (lookups >= maxLookups) continue;
    lookups++;
    const url = await fetchCommonsImage(entry.name);
    cache[key] = url;
    if (url) images[entry.id] = url;
  }

  return { images, cache };
}
