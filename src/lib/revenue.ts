/** raw_data columns that hold a single revenue figure in imported CSVs. */
const SINGLE_REVENUE_KEYS = [
  'company_revenue',
  'revenue',
  'Revenue',
  'annual_revenue',
  'Annual Revenue',
  'estimated_revenue',
  'Estimated Revenue',
];

/** "12,500,000" / "$3M" style numbers -> 12500000; null when it isn't a plain number. */
function parseAmount(value: string | undefined): number | null {
  const clean = String(value ?? '')
    .replace(/[$,\s]/g, '')
    .trim();
  if (!clean || !/^\d+(\.\d+)?$/.test(clean)) return null;
  const n = Number(clean);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** 12500000 -> "$12.5M", 750000 -> "$750K", 1000000000 -> "$1B". */
function compactUsd(n: number): string {
  const units: [number, string][] = [
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ];
  for (const [size, suffix] of units) {
    if (n >= size) return `$${Number((n / size).toFixed(1))}${suffix}`;
  }
  return `$${Math.round(n)}`;
}

/**
 * The company's revenue for the Lead Pipeline, from the imported CSV data.
 * Oppora exports give an estimated range (company_estimated_revenue_minimum / _maximum);
 * other CSVs may have a single revenue column, shown as written when it isn't a plain number.
 */
export function formatCompanyRevenue(raw: Record<string, string> | null | undefined): string | null {
  if (!raw) return null;
  const min = parseAmount(raw.company_estimated_revenue_minimum);
  const max = parseAmount(raw.company_estimated_revenue_maximum);
  if (min && max) return min === max ? compactUsd(min) : `${compactUsd(min)}–${compactUsd(max)}`;
  if (min) return `${compactUsd(min)}+`;
  if (max) return `Up to ${compactUsd(max)}`;

  for (const key of SINGLE_REVENUE_KEYS) {
    const value = raw[key]?.trim();
    if (!value) continue;
    const amount = parseAmount(value);
    return amount ? compactUsd(amount) : value;
  }
  return null;
}
