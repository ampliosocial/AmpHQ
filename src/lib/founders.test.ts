import { describe, expect, it } from 'vitest';
import type { Guest } from '@/types/crm';
import { buildFounderTargets, foundersToCsv, founderKey, isSearchable, nameSig, searchTitle } from './founders';

const company = (id: string, name: string, notes: string, website = ''): Guest =>
  ({ id, agency_id: 'a', name: '', company: name, website, notes } as unknown as Guest);
const person = (id: string, name: string, co: string): Guest =>
  ({ id, agency_id: 'a', name, company: co, notes: '' } as unknown as Guest);

describe('nameSig', () => {
  it('ignores titles and middle names so the same person matches', () => {
    expect(nameSig('Dr. Gurpreet Singh Padda')).toBe('gurpreet|padda');
    expect(nameSig('Gurpreet Padda')).toBe('gurpreet|padda');
    expect(nameSig('Mary Ann de la Cruz')).toBe('mary|cruz');
    expect(nameSig('Daniel')).toBe('daniel');
    expect(nameSig('')).toBe('');
  });
});

describe('buildFounderTargets', () => {
  const leads = [
    company('c1', 'Acme Advisors', 'PEOPLE: Kison Patel – Founder; Jane Doe – CMO', 'https://acme.example/'),
    company('c2', 'Bolt Media', 'PEOPLE: Name not shown – Founder', ''),
    company('c3', 'Cedar Co', "WHAT'S GOOD\n• Weekly show"),
    company('c4', 'Delta Studio', 'PEOPLE: Dr. Gurpreet Singh Padda – Founder', 'https://delta.example'),
  ];
  const pool = [...leads, person('p1', 'Gurpreet Padda', 'Delta Studio')];
  const targets = buildFounderTargets(leads, pool);

  it('lists every named person and role, and skips companies that name nobody', () => {
    expect(targets.map((t) => `${t.company}|${t.person.named ? t.person.name : '(no name)'}`)).toEqual([
      'Acme Advisors|Kison Patel',
      'Acme Advisors|Jane Doe',
      'Bolt Media|(no name)',
      'Delta Studio|Dr. Gurpreet Singh Padda',
    ]);
  });

  it('carries the company row, website and domain for the search', () => {
    expect(targets[0]).toMatchObject({ companyId: 'c1', domain: 'acme.example', key: 'acme advisors::kison|patel' });
    expect(targets[2].domain).toBe('');
  });

  it('marks people already in the People tab, and only named, new people are searchable', () => {
    expect(targets[3].added).toBe(true);
    expect(targets.filter(isSearchable).map((t) => t.person.name)).toEqual(['Kison Patel', 'Jane Doe']);
  });

  it('keys match what the table uses for each person', () => {
    expect(founderKey('acme advisors', targets[0].person)).toBe(targets[0].key);
  });
});

describe('searchTitle', () => {
  it('keeps clean titles and blanks generic ones', () => {
    expect(searchTitle('Founder')).toBe('Founder');
    expect(searchTitle('Co-founder')).toBe('Co-founder');
    expect(searchTitle('CMO')).toBe('CMO');
    expect(searchTitle('host of The Show (not confirmed)')).toBe('');
  });
});

describe('foundersToCsv', () => {
  it('writes a header, quotes commas and marks who is in the People tab', () => {
    const t = buildFounderTargets(
      [company('c1', 'Acme, Inc.', 'PEOPLE: Kison Patel – Founder', 'https://acme.example')],
      []
    );
    expect(foundersToCsv(t)).toBe(
      'Company,Person,Designation,Website,In People tab\r\n"Acme, Inc.",Kison Patel,Founder,https://acme.example,No'
    );
  });
});
