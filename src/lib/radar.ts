import type { RadarItem } from '../types/defense';

/**
 * Human relative time, computed from the real publish date when available.
 * Stored labels ("3h ago") are only a fallback for curated, undated items.
 */
export function radarTime(
  item: Pick<RadarItem, 'publishedAt' | 'timestamp'>,
  now: number = Date.now()
): string {
  if (!item.publishedAt) return item.timestamp;
  const parsed = Date.parse(item.publishedAt);
  if (Number.isNaN(parsed)) return item.timestamp;

  const minutes = Math.floor(Math.max(0, now - parsed) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(parsed).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Newest first. Undated (curated) items keep their original order and go
 * after dated ones instead of interleaving arbitrarily.
 */
export function sortRadarItems<T extends Pick<RadarItem, 'publishedAt'>>(
  items: T[]
): T[] {
  return items
    .map((item, index) => ({
      item,
      index,
      time: item.publishedAt ? Date.parse(item.publishedAt) : Number.NaN,
    }))
    .sort((a, b) => {
      const timeA = Number.isNaN(a.time) ? -Infinity : a.time;
      const timeB = Number.isNaN(b.time) ? -Infinity : b.time;
      if (timeA !== timeB) return timeB - timeA;
      return a.index - b.index;
    })
    .map(({ item }) => item);
}
