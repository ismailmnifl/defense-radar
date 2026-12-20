export type CompareMode = 'countries' | 'coalition' | 'equipment' | 'rankings';

export type RankingDomain =
  | 'overall'
  | 'air'
  | 'navy'
  | 'land'
  | 'airdef'
  | 'drones'
  | 'budget';

export interface CompareRoute {
  mode: CompareMode;
  /** Country or equipment id (depends on mode). */
  a?: string;
  b?: string;
  /** Coalition member lists. */
  listA?: string[];
  listB?: string[];
  domain?: RankingDomain;
}

const MODES: CompareMode[] = [
  'countries',
  'coalition',
  'equipment',
  'rankings',
];

const DOMAINS: RankingDomain[] = [
  'overall',
  'air',
  'navy',
  'land',
  'airdef',
  'drones',
  'budget',
];

const cleanId = (value?: string): string | undefined => {
  const id = value?.trim().toLowerCase();
  return id ? id : undefined;
};

/** Parse a `#/compare/...` deep link; null when the hash is another tab. */
export function parseCompareHash(hash: string): CompareRoute | null {
  const [tab, rawMode, left, right] = hash.replace(/^#\/?/, '').split('/');
  if (tab !== 'compare') return null;

  const mode = (MODES as string[]).includes(rawMode)
    ? (rawMode as CompareMode)
    : 'countries';

  if (mode === 'coalition') {
    const toList = (value?: string) =>
      (value ?? '')
        .split(',')
        .map(cleanId)
        .filter((id): id is string => Boolean(id));
    return { mode, listA: toList(left), listB: toList(right) };
  }

  if (mode === 'rankings') {
    const domain = (DOMAINS as string[]).includes(left)
      ? (left as RankingDomain)
      : 'overall';
    return { mode, domain };
  }

  return { mode, a: cleanId(left), b: cleanId(right) };
}

/** Build the canonical deep link for a compare state. */
export function buildCompareHash(route: CompareRoute): string {
  const base = `#/compare/${route.mode}`;
  switch (route.mode) {
    case 'countries':
    case 'equipment':
      return route.a && route.b ? `${base}/${route.a}/${route.b}` : base;
    case 'coalition':
      return route.listA?.length && route.listB?.length
        ? `${base}/${route.listA.join(',')}/${route.listB.join(',')}`
        : base;
    case 'rankings':
      return route.domain && route.domain !== 'overall'
        ? `${base}/${route.domain}`
        : base;
    default:
      return base;
  }
}
