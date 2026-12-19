import { createHash } from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';
import type { RadarCategory } from '../../src/types/defense';
import { COUNTRY_REGISTRY, flagEmoji } from '../../src/data/countryRegistry';
import { COUNTRY_MATCH_ALIASES, RSS_FEEDS } from './sources';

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

const COMPANIES = [
  'Lockheed Martin',
  'Boeing',
  'Raytheon',
  'Northrop Grumman',
  'General Dynamics',
  'BAE Systems',
  'Dassault',
  'Rheinmetall',
  'KNDS',
  'Baykar',
  'Hanwha',
  'Hyundai Rotem',
  'Naval Group',
  'Mitsubishi',
  'HII',
  'Airbus',
  'Leonardo',
  'Elbit',
  'Saab',
];

function toArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function textOf(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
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
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsTerm(haystack: string, term: string): boolean {
  const cleaned = term.trim().toLowerCase();
  if (!cleaned) return false;
  return new RegExp(`\\b${escapeRegExp(cleaned)}\\b`).test(haystack);
}

const COUNTRIES_LONGEST_FIRST = [...COUNTRY_REGISTRY].sort(
  (a, b) => b.name.length - a.name.length
);

function matchCountry(text: string) {
  const lower = text.toLowerCase();
  for (const country of COUNTRIES_LONGEST_FIRST) {
    if (containsTerm(lower, country.name)) return country;
  }
  for (const country of COUNTRY_REGISTRY) {
    const aliases = COUNTRY_MATCH_ALIASES[country.id];
    if (aliases?.some((alias) => containsTerm(lower, alias))) return country;
  }
  return null;
}

function classifyCategory(text: string): RadarCategory {
  const lower = text.toLowerCase();
  if (/(rumor|talks|weigh|consider|eyeing|potential|reportedly|negotiating)/.test(lower))
    return 'Rumor';
  if (/(budget|gdp|spending|economy|export|industry|contract value|billion|funding)/.test(lower))
    return 'Economy';
  if (/(deploy|drill|exercise|sail|patrol|intercept|strike|movement|carrier|fleet)/.test(lower))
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
        const country = matchCountry(combined);
        if (!country) continue;
        seen.add(id);

        const publishedRaw = textOf(item.pubDate ?? item.published ?? item.updated);
        const publishedAt = Number.isNaN(Date.parse(publishedRaw))
          ? new Date().toISOString()
          : new Date(publishedRaw).toISOString();

        const category = classifyCategory(combined);
        const company = COMPANIES.find((name) =>
          combined.toLowerCase().includes(name.toLowerCase())
        );

        const enclosure = item.enclosure as Record<string, unknown> | undefined;
        const media = item['media:content'] as Record<string, unknown> | undefined;
        const imageFromHtml = description.match(/https?:\/\/[^\s"']+\.(?:jpg|jpeg|png|webp)/i)?.[0];
        const imageUrl = enclosure?.['@_url']
          ? String(enclosure['@_url'])
          : media?.['@_url']
          ? String(media['@_url'])
          : imageFromHtml;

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
          summary: description.slice(0, 220) + (description.length > 220 ? '...' : ''),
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
