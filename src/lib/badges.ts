import type { RadarItem } from '../types/defense';

/** Shared color classes for source-tier chips. */
export function sourceTierColor(
  tier: RadarItem['sourceTier'] | string
): string {
  if (tier.startsWith('Tier 1')) {
    return 'text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25';
  }
  if (tier.startsWith('Tier 2')) {
    return 'text-indigo-700 dark:text-indigo-300 bg-indigo-500/10 border-indigo-500/25';
  }
  return 'text-amber-700 dark:text-amber-400 bg-amber-500/10 border-amber-500/25';
}

const RATING_LABELS: Record<string, string> = {
  CAP: 'Capability',
  REL: 'Reliability',
  CST: 'Cost efficiency',
  CMB: 'Combat proven',
};

/** Full name for a rating abbreviation (CAP/REL/CST/CMB). */
export function ratingLabel(key: string): string {
  return RATING_LABELS[key] ?? key;
}
