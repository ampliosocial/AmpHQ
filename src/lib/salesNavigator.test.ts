import { describe, expect, it } from 'vitest';
import { salesNavigatorLink, salesNavigatorPeopleUrl, salesNavTier } from './salesNavigator';

const queryOf = (url: string) => decodeURIComponent(url.split('query=')[1]);

describe('salesNavTier', () => {
  it('reads the lower end of the Employees band', () => {
    expect(salesNavTier('2–10')).toBe('small');
    expect(salesNavTier('11-50')).toBe('small');
    expect(salesNavTier('51–200')).toBe('mid');
    expect(salesNavTier('201-500')).toBe('large');
    expect(salesNavTier('1,001–5,000')).toBe('large');
    expect(salesNavTier('10001+')).toBe('large');
    expect(salesNavTier('35')).toBe('small');
  });
  it('treats an unknown size as small', () => {
    expect(salesNavTier('')).toBe('small');
    expect(salesNavTier(null)).toBe('small');
    expect(salesNavTier('—')).toBe('small');
  });
});

describe('salesNavigatorLink', () => {
  it('is empty without a company name', () => {
    expect(salesNavigatorLink('', '11-50').url).toBe('');
    expect(salesNavigatorPeopleUrl(null)).toBe('');
  });

  it('small companies: founders, owners and C-level, any title', () => {
    const { url, tier } = salesNavigatorLink('Acme Corp', '11–50');
    expect(tier).toBe('small');
    expect(url.startsWith('https://www.linkedin.com/sales/search/people?query=')).toBe(true);
    const q = queryOf(url);
    expect(q).toContain('(type:CURRENT_COMPANY,values:List((text:Acme%20Corp,selectionType:INCLUDED)))');
    expect(q).toContain('(id:320,text:Owner%20%2F%20Partner,selectionType:INCLUDED)');
    expect(q).toContain('(id:310,text:CXO,selectionType:INCLUDED)');
    expect(q).not.toContain('id:300');
    expect(q).not.toContain('CURRENT_TITLE');
  });

  it('mid-size companies add VPs and Directors, limited to leadership and marketing titles', () => {
    const q = queryOf(salesNavigatorLink('Acme Corp', '51-200').url);
    expect(q).toContain('(id:300,text:Vice%20President,selectionType:INCLUDED)');
    expect(q).toContain('(id:220,text:Director,selectionType:INCLUDED)');
    expect(q).toContain('(type:CURRENT_TITLE,values:List((text:CEO,selectionType:INCLUDED),(text:Founder,selectionType:INCLUDED),(text:Marketing');
  });

  it('large companies target marketing and content leaders, not the owner', () => {
    const q = queryOf(salesNavigatorLink('Acme Corp', '1,001–5,000').url);
    expect(q).not.toContain('id:320');
    expect(q).toContain('(text:Video,selectionType:INCLUDED)');
    expect(q).not.toContain('(text:CEO,');
  });

  it('escapes characters that would break the query', () => {
    const q = queryOf(salesNavigatorLink('McFarland & Company, Inc. (Publishers)').url);
    expect(q).toContain('text:McFarland%20%26%20Company%2C%20Inc.%20%28Publishers%29,');
  });
});

describe('salesNavigatorLink with notes', () => {
  it('searches the host the notes name, at that company', () => {
    const link = salesNavigatorLink('Acme Corp', '11–50', { name: 'Jane Doe', title: 'CEO', searchTitles: ['CEO'] });
    expect(link.source).toBe('notes_name');
    expect(link.who).toContain('Jane Doe (CEO)');
    const q = queryOf(link.url);
    expect(q).toContain('(keywords:Jane%20Doe,filters:List((type:CURRENT_COMPANY,values:List((text:Acme%20Corp,');
    expect(q).not.toContain('SENIORITY_LEVEL');
  });

  it("searches the host's role when the notes give no name", () => {
    const link = salesNavigatorLink('Acme Corp', '201-500', { name: null, title: null, searchTitles: ['Founder', 'Co-Founder', 'CEO'] });
    expect(link.source).toBe('notes_role');
    expect(queryOf(link.url)).toContain('(type:CURRENT_TITLE,values:List((text:Founder,selectionType:INCLUDED),(text:Co-Founder,selectionType:INCLUDED),(text:CEO,selectionType:INCLUDED)))');
  });

  it('falls back to the size search without a host', () => {
    expect(salesNavigatorLink('Acme Corp', '11–50', null).source).toBe('size');
  });
});
