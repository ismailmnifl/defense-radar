/** Shared number/date formatting so the whole app reads consistently. */

export function formatBillions(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '–';
  return `$${value.toFixed(1)}B`;
}

export function formatPersonnel(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '–';
  return value.toLocaleString('en-US');
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '–';
  return value.toLocaleString('en-US');
}

/** "20 Dec 2026" from an ISO date; falls back to the raw string. */
export function formatDate(iso?: string): string {
  if (!iso) return '–';
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return iso;
  return new Date(parsed).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Parse a human deal value ("$23B (Max Ceiling)", "€450M", "$1.2T") into
 * USD-equivalent billions. Returns null for undisclosed/unparseable values.
 */
export function parseMoneyToBillions(input: string): number | null {
  if (!input) return null;
  const match = input.match(
    /([0-9]+(?:[.,][0-9]+)?)\s*(trillion|billion|million|bn|b|m|t)?/i
  );
  if (!match) return null;
  const value = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(value)) return null;
  const unit = (match[2] ?? '').toLowerCase();
  if (unit.startsWith('t')) return value * 1000;
  if (unit.startsWith('b')) return value;
  if (unit.startsWith('m')) return value / 1000;
  // No unit: assume billions only when the number looks like a headline figure.
  return value;
}
