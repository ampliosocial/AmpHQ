import { describe, it, expect } from 'vitest';
import { companyDomain, isCompanySearched } from './shared';

describe('companyDomain', () => {
  it('reduces a company website to its bare domain', () => {
    expect(companyDomain('https://www.Acme.com/about?ref=1')).toBe('acme.com');
    expect(companyDomain('acme.io')).toBe('acme.io');
    expect(companyDomain('http://shop.acme.co.uk:8080/')).toBe('shop.acme.co.uk');
  });

  it('returns null when there is no usable company website', () => {
    expect(companyDomain('')).toBeNull();
    expect(companyDomain('N/A')).toBeNull();
    expect(companyDomain('https://www.youtube.com/@acme')).toBeNull();
    expect(companyDomain('https://linkedin.com/company/acme')).toBeNull();
  });
});

describe('isCompanySearched', () => {
  it('treats finished searches as searched, and failed or unfinished ones as retryable', () => {
    expect(isCompanySearched({ 'Oppora Status': '2 found' })).toBe(true);
    expect(isCompanySearched({ 'Oppora Status': 'Nobody found' })).toBe(true);
    expect(isCompanySearched({ 'Oppora Status': 'Search failed' })).toBe(false);
    expect(isCompanySearched({ 'Oppora Status': 'Searching' })).toBe(false);
    expect(isCompanySearched({})).toBe(false);
  });
});
