import { describe, expect, it } from 'vitest';
import { formatCompanySize } from './companySize';

describe('formatCompanySize', () => {
  it('reads the Oppora size band', () => {
    expect(formatCompanySize({ company_size: '11-50' })).toBe('11–50');
  });
  it('keeps open-ended bands and counts as written', () => {
    expect(formatCompanySize({ company_size: '10001+' })).toBe('10001+');
    expect(formatCompanySize({ Employees: '35' })).toBe('35');
  });
  it('falls back to other column names', () => {
    expect(formatCompanySize({ employee_count: '1,200' })).toBe('1,200');
  });
  it('returns null when there is nothing usable', () => {
    expect(formatCompanySize({ company_size: '' })).toBeNull();
    expect(formatCompanySize({ company_size: '—' })).toBeNull();
    expect(formatCompanySize(undefined)).toBeNull();
  });
});
