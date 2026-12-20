import { createHash } from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';
import type { RadarCategory } from '../../src/types/defense';
import { COUNTRY_REGISTRY, flagEmoji } from '../../src/data/countryRegistry';
import { COUNTRY_MATCH_ALIASES, DEFENSE_COMPANIES, RSS_FEEDS } from './sources';

export interface RadarNewsItem {
  id: string;
  title: string;
  category: RadarCategory;
  countryId: string;
  countryName: string;
  countryFlag: string;
  company?: string;
  source: string;
  sourceTier: string;
  publishedAt: string;
  timestamp: string;
  confidence: 'Confirmed' | 'Likely' | 'Unverified';
  impact: 'High' | 'Medium' | 'Low';
  summary: string;
  imageUrl?: string;
  link?: string;
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  cdataPropName: '__cdata',
});

function toArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function textOf(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number')
    return String(value);
  if (Array.isArray(value)) return textOf(value[0]);
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if ('__cdata' in obj) return String(obj.__cdata);
    if ('#text' in obj) return String(obj['#text']);
  }
  return '';
}

function linkOf(item: Record<string, unknown>): string {
  const link = item.link;
  if (typeof link === 'string') return link;
  if (Array.isArray(link)) {
    for (const entry of link) {
      const found = linkOf({ link: entry });
      if (found) return found;
    }
    return '';
  }
  if (link && typeof link === 'object') {
    const obj = link as Record<string, unknown>;
    if (obj['@_href']) return String(obj['@_href']);
    if (obj['#text']) return String(obj['#text']);
  }
  return '';
}

function stripHtml(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&apos;/g, "'")
    .replace(/&hellip;/g, '…')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&#x([0-9a-f]+);/gi, (_, code) =>
      String.fromCodePoint(parseInt(code, 16))
    )
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();
}

/** RSS images are often http:// or protocol-relative; only valid https URLs pass. */
function secureUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const upgraded = url
    .trim()
    .replace(/^http:\/\//i, 'https://')
    .replace(/^\/\//, 'https://');
  try {
    const parsed = new URL(upgraded);
    return parsed.protocol === 'https:' ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
}

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function termPattern(term: string): RegExp | null {
  const cleaned = term.trim().toLowerCase();
  if (!cleaned) return null;
  // Word boundaries only where the term starts/ends with a word character:
  // "u.s." must still match even though it ends with a dot.
  const start = /^\w/.test(cleaned) ? '\\b' : '';
  const end = /\w$/.test(cleaned) ? '\\b' : '';
  return new RegExp(`${start}${escapeRegExp(cleaned)}${end}`);
}

export function containsTerm(haystack: string, term: string): boolean {
  const pattern = termPattern(term);
  return pattern ? pattern.test(haystack) : false;
}

interface CountryMatch {
  country: (typeof COUNTRY_REGISTRY)[number];
  inTitle: boolean;
  position: number;
}

/**
 * Attribute a story to one country: mentions in the title beat description
 * matches, then the earliest mention wins. This keeps joint deals/foreign
 * sales on the country the headline is actually about.
 */
export function matchCountry(text: string, title = '') {
  const lower = text.toLowerCase();
  const titleLower = title.toLowerCase();
  const matches = new Map<string, CountryMatch>();

  const consider = (
    country: (typeof COUNTRY_REGISTRY)[number],
    term: string
  ) => {
    const pattern = termPattern(term);
    if (!pattern) return;
    const found = lower.match(pattern);
    if (!found || found.index === undefined) return;
    const position = found.index;
    const inTitle = pattern.test(titleLower);
    const existing = matches.get(country.id);
    if (
      !existing ||
      (!existing.inTitle && inTitle) ||
      (existing.inTitle === inTitle && position < existing.position)
    ) {
      matches.set(country.id, { country, inTitle, position });
    }
  };

  for (const country of COUNTRY_REGISTRY) {
    consider(country, country.name);
  }
  for (const country of COUNTRY_REGISTRY) {
    for (const alias of COUNTRY_MATCH_ALIASES[country.id] ?? []) {
      consider(country, alias);
    }
  }

  return (
    [...matches.values()].sort(
      (a, b) => Number(b.inTitle) - Number(a.inTitle) || a.position - b.position
    )[0]?.country ?? null
  );
}

function classifyCategory(text: string): RadarCategory {
  const lower = text.toLowerCase();
  if (
    /(rumor|talks|weigh|consider|eyeing|potential|reportedly|negotiating)/.test(
      lower
    )
  )
    return 'Rumor';
  if (
    /(budget|gdp|spending|economy|export|industry|contract value|billion|funding)/.test(
      lower
    )
  )
    return 'Economy';
  if (
    /(deploy|drill|exercise|sail|patrol|intercept|strike|movement|carrier|fleet)/.test(
      lower
    )
  )
    return 'Movement';
  return 'Purchase';
}

function formatRelativeTime(isoDate: string): string {
  const parsed = Date.parse(isoDate);
  if (Number.isNaN(parsed)) return 'Today';
  const diffHours = Math.max(1, Math.floor((Date.now() - parsed) / 3_600_000));
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${Math.floor(diffHours / 24)}d ago`;
}

function itemId(linkOrTitle: string): string {
  return `rss-${createHash('sha1').update(linkOrTitle).digest('hex').slice(0, 16)}`;
}

export async function collectRssItems(): Promise<RadarNewsItem[]> {
  const collected: RadarNewsItem[] = [];
  const seen = new Set<string>();

  for (const feed of RSS_FEEDS) {
    try {
      const res = await fetch(feed.url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AegisDefenseRadar/1.0)',
          Accept: 'application/rss+xml, application/xml, text/xml',
        },
      });
      if (!res.ok) continue;

      const parsed = parser.parse(await res.text()) as Record<string, any>;
      const rawItems: Record<string, unknown>[] = [
        ...toArray(parsed.rss?.channel?.item),
        ...toArray(parsed.feed?.entry),
      ];

      for (const item of rawItems.slice(0, 15)) {
        const title = stripHtml(textOf(item.title));
        if (!title) continue;

        const description = stripHtml(
          textOf(item.description ?? item.summary ?? item['content:encoded'])
        );
        const link = linkOf(item);
        const id = itemId(link || title);
        if (seen.has(id)) continue;

        const combined = `${title} ${description}`;
        const country = matchCountry(combined, title);
        if (!country) continue;
        seen.add(id);

        const publishedRaw = textOf(
          item.pubDate ?? item.published ?? item.updated
        );
        const publishedAt = Number.isNaN(Date.parse(publishedRaw))
          ? new Date().toISOString()
          : new Date(publishedRaw).toISOString();

        const category = classifyCategory(combined);
        const company = DEFENSE_COMPANIES.find((name) =>
          combined.toLowerCase().includes(name.toLowerCase())
        );

        const enclosure = item.enclosure as Record<string, unknown> | undefined;
        const media = item['media:content'] as
          Record<string, unknown> | undefined;
        const imageFromHtml = description.match(
          /https?:\/\/[^\s"']+\.(?:jpg|jpeg|png|webp)/i
        )?.[0];
        const imageUrl = secureUrl(
          enclosure?.['@_url']
            ? String(enclosure['@_url'])
            : media?.['@_url']
              ? String(media['@_url'])
              : imageFromHtml
        );

        collected.push({
          id,
          title,
          category,
          countryId: country.id,
          countryName: country.name,
          countryFlag: flagEmoji(country.iso2),
          company,
          source: feed.name,
          sourceTier: feed.tier,
          publishedAt,
          timestamp: formatRelativeTime(publishedAt),
          confidence: category === 'Rumor' ? 'Likely' : 'Confirmed',
          impact: 'Medium',
          summary:
            description.slice(0, 220) + (description.length > 220 ? '...' : ''),
          imageUrl,
          link: link || undefined,
        });
      }
    } catch {
      // A broken feed must not stop the pipeline.
    }
  }

  return collected;
}
