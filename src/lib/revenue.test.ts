import { describe, it, expect } from 'vitest';
import { formatCompanyRevenue } from './revenue';

describe('formatCompanyRevenue', () => {
  it('shows the estimated range from an Oppora company export', () => {
    expect(
      formatCompanyRevenue({ company_estimated_revenue_minimum: '10000000.0', company_estimated_revenue_maximum: '20000000.0' })
    ).toBe('$10M–$20M');
    expect(
      formatCompanyRevenue({ company_estimated_revenue_minimum: '500000000.0', company_estimated_revenue_maximum: '1000000000.0' })
    ).toBe('$500M–$1B');
    expect(
      formatCompanyRevenue({ company_estimated_revenue_minimum: '1000000.0', company_estimated_revenue_maximum: '2500000.0' })
    ).toBe('$1M–$2.5M');
  });

  it('handles one-sided ranges', () => {
    expect(formatCompanyRevenue({ company_estimated_revenue_minimum: '50000000', company_estimated_revenue_maximum: '' })).toBe('$50M+');
    expect(formatCompanyRevenue({ company_estimated_revenue_minimum: '', company_estimated_revenue_maximum: '750000' })).toBe('Up to $750K');
  });

  it('reads a plain revenue column from other CSVs', () => {
    expect(formatCompanyRevenue({ Revenue: '$12,500,000' })).toBe('$12.5M');
    expect(formatCompanyRevenue({ annual_revenue: '3000000' })).toBe('$3M');
    expect(formatCompanyRevenue({ revenue: '10M - 50M' })).toBe('10M - 50M');
  });

  it('returns null when there is no revenue', () => {
    expect(formatCompanyRevenue({})).toBeNull();
    expect(formatCompanyRevenue(undefined)).toBeNull();
    expect(formatCompanyRevenue({ company_estimated_revenue_minimum: '', company_estimated_revenue_maximum: '' })).toBeNull();
  });
});
