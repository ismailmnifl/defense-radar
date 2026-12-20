/**
 * Integer percentages that always sum to exactly 100 (largest remainder
 * method), so rounded shares never overflow or leave gaps in stacked bars.
 */
export function percentShares(counts: number[]): number[] {
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (total <= 0) return counts.map(() => 0);

  const exact = counts.map((count) => (count / total) * 100);
  const shares = exact.map((value) => Math.floor(value));
  let remainder = 100 - shares.reduce((sum, share) => sum + share, 0);

  const byFraction = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction);

  for (let i = 0; i < byFraction.length && remainder > 0; i += 1) {
    const target = byFraction[i];
    if (!target) continue;
    shares[target.index] = (shares[target.index] ?? 0) + 1;
    remainder -= 1;
  }

  return shares;
}
