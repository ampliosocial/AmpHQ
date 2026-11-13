import { describe, expect, it } from 'vitest';
import { salesNavigatorPeopleUrl } from './salesNavigator';

describe('salesNavigatorPeopleUrl', () => {
  it('is empty without a company name', () => {
    expect(salesNavigatorPeopleUrl('')).toBe('');
    expect(salesNavigatorPeopleUrl('   ')).toBe('');
    expect(salesNavigatorPeopleUrl(null)).toBe('');
  });

  it('opens a Sales Navigator people search at that company, decision makers only', () => {
    const url = salesNavigatorPeopleUrl('Acme Corp');
    expect(url.startsWith('https://www.linkedin.com/sales/search/people?query=')).toBe(true);
    const query = decodeURIComponent(url.split('query=')[1]);
    expect(query).toContain('(type:CURRENT_COMPANY,values:List((text:Acme%20Corp,selectionType:INCLUDED)))');
    expect(query).toContain('(id:320,text:Owner%20%2F%20Partner,selectionType:INCLUDED)');
    expect(query).toContain('(id:310,text:CXO,selectionType:INCLUDED)');
    expect(query).toContain('(id:300,text:Vice%20President,selectionType:INCLUDED)');
  });

  it('escapes characters that would break the query', () => {
    const query = decodeURIComponent(salesNavigatorPeopleUrl('McFarland & Company, Inc. (Publishers)').split('query=')[1]);
    expect(query).toContain('text:McFarland%20%26%20Company%2C%20Inc.%20%28Publishers%29,');
  });
});
