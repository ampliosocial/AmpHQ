import { describe, expect, it } from 'vitest';
import { bestEpisodeAge, cleanRating, companyKey, domainOf, leadSetNotes, matchPaste, missingFor, parsePaste, parsePocs, REQUIRED_FOR_GOOD } from './shared';
import { parsePeople } from '@/lib/peopleNotes';

describe('parsePaste', () => {
  it('reads a CSV with a header and quoted notes holding commas and line breaks', () => {
    const rows = parsePaste('website,notes,prime_poc,rating\nbrightline.com,"58 min episodes, no Shorts\nPitch clips","Maya Ortiz – Founder",Good');
    expect(rows).toEqual([{ website: 'brightline.com', company: '', notes: '58 min episodes, no Shorts\nPitch clips', prime_poc: 'Maya Ortiz – Founder', rating: 'Good' }]);
  });
  it('reads tab-separated rows without a header in website, notes, poc, rating order', () => {
    expect(parsePaste('acme.com\tnice\tJo Lee – CEO\tbad')[0]).toMatchObject({ website: 'acme.com', notes: 'nice', prime_poc: 'Jo Lee – CEO', rating: 'bad' });
  });
  it('reads a "company" column when there is no website', () => {
    expect(parsePaste('Company,Rating\nAcme Inc,skip')[0]).toMatchObject({ company: 'Acme Inc', rating: 'skip' });
  });
});

describe('matching', () => {
  const leads = [
    { id: 'a', name: 'Acme Podcast', company: 'Acme LLC', website: 'https://www.acme.com', notes: '', prime_poc: '', rating: '' as const },
    { id: 'b', name: 'Beta', company: 'Beta Group', website: '', notes: 'old', prime_poc: '', rating: 'bad' as const },
  ];
  it('matches by domain, then company name, and only fills empty fields unless replace is on', () => {
    const rows = parsePaste('website,company,notes,rating\nacme.com,,new notes,good\n,The Beta Group,newer,good\nnowhere.io,,x,good');
    const { preview, changes } = matchPaste(rows, leads, false);
    expect(preview.map((p) => p.result)).toEqual(['update', 'same', 'no_match']);
    expect(changes.get('a')).toEqual({ notes: 'new notes', rating: 'good' });
    expect(matchPaste(rows, leads, true).changes.get('b')).toEqual({ notes: 'newer', rating: 'good' });
  });
});

describe('Good lead -> Lead Set', () => {
  it('writes a PEOPLE line the Prime POC column reads back, then the notes', () => {
    const notes = leadSetNotes({ prime_poc: 'Jane Doe – Founder; Sam Ortiz - CMO', notes: 'WHAT\'S GOOD\n• weekly show' });
    expect(notes.startsWith('PEOPLE: Jane Doe – Founder; Sam Ortiz – CMO')).toBe(true);
    const people = parsePeople(notes, 'Acme');
    expect(people.map((p) => [p.name, p.title])).toEqual([
      ['Jane Doe', 'Founder'],
      ['Sam Ortiz', 'CMO'],
    ]);
    expect(leadSetNotes({ prime_poc: '', notes: 'only notes' })).toBe('only notes');
  });
});

describe('helpers', () => {
  it('cleans ratings, domains and company names', () => {
    expect([cleanRating('Good'), cleanRating('s'), cleanRating('maybe')]).toEqual(['good', 'skip', null]);
    expect(domainOf('https://www.Acme.com/about?x=1')).toBe('acme.com');
    expect(companyKey('The Acme Group, LLC')).toBe('acme');
  });
  it('splits Prime POCs', () => {
    expect(parsePocs('Jane Doe – Founder; Sam Ortiz - CMO')).toEqual([
      { name: 'Jane Doe', title: 'Founder' },
      { name: 'Sam Ortiz', title: 'CMO' },
    ]);
    expect(parsePocs('none')).toEqual([]);
  });
  it('reports what a Good lead still lacks, and the WHY note for Bad and Skip', () => {
    const full = REQUIRED_FOR_GOOD.map((s) => (s === 'Best episode:' ? 'Best episode: "Ep 4" 12 days ago' : `${s} x`)).join('\n');
    expect(missingFor({ rating: 'good', notes: full, prime_poc: 'Jo Lee – CEO' })).toEqual([]);
    expect(missingFor({ rating: 'good', notes: full, prime_poc: '' })).toEqual(['Prime POC']);
    expect(missingFor({ rating: 'bad', notes: ' ', prime_poc: '' })).toEqual(['WHY note (every Bad or Skip lead says why)']);
    expect(bestEpisodeAge('Best episode: "x" 3 months ago')).toBe(90);
  });
});
