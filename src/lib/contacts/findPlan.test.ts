import { describe, expect, it } from 'vitest';
import { capNewPeople, companyPeople, estimateContactRun, leadsWorthEmailing } from './findPlan';

const opts = { leadLimit: 3, max: 4, primeFirst: true, findAgain: false };

describe('estimateContactRun', () => {
  it('counts Prime POC emails and Oppora people as an upper bound', () => {
    const e = estimateContactRun(
      [
        { website: 'acme.com', searched: false, people: 0, pocsToFind: 2 },
        { website: 'beta.io', searched: false, people: 1, pocsToFind: 0 },
      ],
      opts
    );
    expect(e.pocs).toBe(2);
    expect(e.toSearch).toBe(2);
    expect(e.total).toBe(2 + 2 * 3 * 2);
  });
  it('leaves out companies with no website, full ones, and searched ones unless findAgain', () => {
    const cs = [
      { website: '', searched: false, people: 0, pocsToFind: 1 },
      { website: 'full.com', searched: false, people: 4, pocsToFind: 1 },
      { website: 'old.com', searched: true, people: 1, pocsToFind: 1 },
    ];
    const e = estimateContactRun(cs, opts);
    expect(e).toMatchObject({ noWebsite: 1, full: 1, alreadySearched: 1, toSearch: 0, pocs: 1 });
    expect(estimateContactRun(cs, { ...opts, findAgain: true }).toSearch).toBe(1);
  });
  it('costs no POC credits when Prime POC first is off', () => {
    expect(estimateContactRun([{ website: 'a.com', searched: false, people: 0, pocsToFind: 2 }], { ...opts, primeFirst: false }).pocs).toBe(0);
  });
  it('caps POC lookups at the free places', () => {
    expect(estimateContactRun([{ website: 'a.com', searched: false, people: 3, pocsToFind: 2 }], opts).pocs).toBe(1);
  });
});

describe('leadsWorthEmailing', () => {
  it('drops the Prime POC found again and stops at the free places', () => {
    const have = new Map([['c1', companyPeople([{ name: 'Daniel Reyes' }])]]);
    const leads = ['Daniel Reyes', 'Ana Ito', 'Bo Lee', 'Cy Park', 'Di Wu'].map((name) => ({ companyId: 'c1', name }));
    expect(leadsWorthEmailing(leads, have, 4).map((l) => l.name)).toEqual(['Ana Ito', 'Bo Lee', 'Cy Park']);
  });
  it('treats a company with nobody as four free places', () => {
    const leads = ['A One', 'B Two'].map((name) => ({ companyId: 'c2', name }));
    expect(leadsWorthEmailing(leads, new Map(), 4)).toHaveLength(2);
  });
});

describe('capNewPeople', () => {
  it('never goes past four with two Prime POCs already there', () => {
    const have = companyPeople([{ name: 'Daniel Reyes' }, { name: 'Maria Cole' }]);
    const got = capNewPeople(['Maria Cole', 'Ana Ito', 'Bo Lee', 'Cy Park'].map((name) => ({ name })), have, 4);
    expect(got.map((l) => l.name)).toEqual(['Ana Ito', 'Bo Lee']);
  });
});
