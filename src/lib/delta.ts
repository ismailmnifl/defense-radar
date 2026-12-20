export interface VisitSnapshot {
  seenAt: string;
  radarIds: string[];
  dealIds: string[];
}

export interface VisitDelta {
  newRadarIds: string[];
  newDealIds: string[];
}

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'string');

/** Validate a persisted snapshot (localStorage can be corrupted). */
export function readVisitSnapshot(raw: unknown): VisitSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  if (
    typeof value.seenAt !== 'string' ||
    !isStringArray(value.radarIds) ||
    !isStringArray(value.dealIds)
  ) {
    return null;
  }
  return {
    seenAt: value.seenAt,
    radarIds: value.radarIds,
    dealIds: value.dealIds,
  };
}

/** What is new compared to the previous visit (first visit = nothing). */
export function computeVisitDelta(
  snapshot: VisitSnapshot | null,
  radarIds: string[],
  dealIds: string[]
): VisitDelta {
  if (!snapshot) return { newRadarIds: [], newDealIds: [] };
  const seenRadar = new Set(snapshot.radarIds);
  const seenDeals = new Set(snapshot.dealIds);
  return {
    newRadarIds: radarIds.filter((id) => !seenRadar.has(id)),
    newDealIds: dealIds.filter((id) => !seenDeals.has(id)),
  };
}

export function createVisitSnapshot(
  radarIds: string[],
  dealIds: string[],
  now: Date = new Date()
): VisitSnapshot {
  return {
    seenAt: now.toISOString(),
    // Cap the lists so the snapshot never grows without bound.
    radarIds: [...new Set(radarIds)].slice(-400),
    dealIds: [...new Set(dealIds)].slice(-400),
  };
}
