export interface WikiSummary {
  extract?: string;
  imageUrl?: string;
  pageUrl?: string;
}

export interface WikiLookupResult {
  data: WikiSummary | null;
  /** True when the request failed (offline/blocked) instead of finding nothing. */
  offline: boolean;
}

/** Successful lookups (including "no article") are cached for the session. */
const summaryCache = new Map<string, WikiSummary | null>();

async function fetchSummary(title: string): Promise<{
  extract?: string;
  originalimage?: { source?: string };
  thumbnail?: { source?: string };
  content_urls?: { desktop?: { page?: string } };
} | null> {
  const res = await fetch(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      title
    )}`
  );
  if (!res.ok) return null;
  return res.json();
}

async function lookup(name: string): Promise<WikiSummary | null> {
  let data = await fetchSummary(name);
  if (!data?.extract) {
    const searchRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        name
      )}&srlimit=1&origin=*&format=json&formatversion=2`
    );
    if (searchRes.ok) {
      const searchJson = (await searchRes.json()) as {
        query?: { search?: { title: string }[] };
      };
      const topTitle = searchJson.query?.search?.[0]?.title;
      if (topTitle) data = await fetchSummary(topTitle);
    }
  }
  if (!data) return null;
  const imageUrl = data.originalimage?.source ?? data.thumbnail?.source;
  return {
    extract: data.extract,
    imageUrl,
    pageUrl: data.content_urls?.desktop?.page,
  };
}

/**
 * Wikipedia summary with an in-memory cache. Network failures are not cached,
 * so a later attempt can succeed once the connection is back.
 */
export async function getWikiSummary(name: string): Promise<WikiLookupResult> {
  const key = name.trim().toLowerCase();
  if (summaryCache.has(key)) {
    return { data: summaryCache.get(key) ?? null, offline: false };
  }
  try {
    const data = await lookup(name);
    summaryCache.set(key, data);
    return { data, offline: false };
  } catch {
    return { data: null, offline: true };
  }
}
