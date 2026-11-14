import { describe, expect, it } from 'vitest';
import { parseLeadFile } from './leadFileImporter';
import { daysSince, normalizeTier, parseCount } from './ytClassificationColumns';

// The local classification bot's sheet: one row per Google Maps business, YouTube columns filled when a channel was found.
const HEAD =
  'Name,URL,Query,Rating,Reviews,Phone,Address,Website,Company Domain,Industry,Location,Employee Count,Revenue,Website (found),YT Link,Subscribers,Total Videos,Long Form Videos,Short Form Videos,Latest Video Title,Latest Video,Last Upload,Activeness,Uploads Last 30 Days,Upload Rhythm,Typical Length (min),Channel Country,Tier,Verdict,Score,Logic,Why This Tier';
const WITH_CHANNEL =
  'Acme Advisors,https://www.google.com/maps/place/Acme,Business Consultants in Jacksonville Florida,5.0,1,+1 904 555 0100,Jax,-,google.com,Consulting,Jacksonville,11-50,$1M-$5M,https://acme.example,https://www.youtube.com/@acme,"1,250",80,12,3,Ep 9 with Jo Bloggs,2026-11-01,3 days ago,Active,4,weekly,48,United States,A,podcast,7.5,rule x,Interview show with guests';
const NO_CHANNEL =
  'Plain Co,https://www.google.com/maps/place/Plain,Business Consultants in Jacksonville Florida,4.0,2,+1 904 555 0101,Jax,https://plain.example,plain.example,,,,,-,,,,,,,,,,,,,,,,,';

const parse = (...rows: string[]) =>
  parseLeadFile(new File([[HEAD, ...rows].join('\n')], 'bot.csv', { type: 'text/csv' }), 'yt_sorting');

describe("Sorting library import: the local bot's sheet", () => {
  it('uses the Name as the company and a real website, not the domain column or the Maps link', async () => {
    const r = await parse(WITH_CHANNEL, NO_CHANNEL);
    expect(r.leads).toHaveLength(2);
    expect(r.leads[0]).toMatchObject({ name: 'Acme Advisors', company: 'Acme Advisors', website: 'https://acme.example', youtube: 'https://www.youtube.com/@acme' });
    expect(r.leads[1]).toMatchObject({ company: 'Plain Co', website: 'https://plain.example', youtube: '' });
  });

  it('reads every classification column', async () => {
    const r = await parse(WITH_CHANNEL);
    expect(r.leads[0].yt_classification).toMatchObject({
      tier: 'A', verdict: 'podcast', score: 7.5, subscribers: 1250, videoCount: 80, longVideoCount: 12, shortVideoCount: 3,
      uploadRhythm: 'weekly', uploadsLast30d: 4, medianMinutes: 48, country: 'United States', daysSinceLastUpload: 3,
      reasons: 'Interview show with guests', sampleTitles: 'Ep 9 with Jo Bloggs',
    });
    expect(r.leads[0].raw_data?.['Employee Count']).toBe('11-50'); // every column is also kept
  });

  it('leaves a row with no YouTube data unclassified', async () => {
    const r = await parse(NO_CHANNEL);
    expect(r.leads[0].yt_classification).toBeUndefined();
  });
});

describe('daysSince', () => {
  const NOW = Date.UTC(2026, 10, 15);
  it('reads relative and absolute last-upload values', () => {
    expect(daysSince('3 days ago', NOW)).toBe(3);
    expect(daysSince('2 weeks ago', NOW)).toBe(14);
    expect(daysSince('1 month ago', NOW)).toBe(30);
    expect(daysSince('yesterday', NOW)).toBe(1);
    expect(daysSince('today', NOW)).toBe(0);
    expect(daysSince('12', NOW)).toBe(12);
    expect(daysSince('2026-11-05', NOW)).toBe(10);
    expect(daysSince('', NOW)).toBeUndefined();
    expect(daysSince('n/a', NOW)).toBeUndefined();
  });
  it('reads an Excel date number', () => {
    expect(daysSince(46327, NOW)).toBe(Math.floor((NOW - (Date.UTC(1899, 11, 30) + 46327 * 864e5)) / 864e5));
  });
});

describe('normalizeTier / parseCount', () => {
  it('reads tiers written in different ways', () => {
    expect(['A', 'a', 'Tier A', 'TIER_B', 'Tier C Others', 'Podcast', 'Long Form', '', 'Unclassified'].map(normalizeTier)).toEqual([
      'A', 'A', 'A', 'B', 'C', 'A', 'B', '', '',
    ]);
  });
  it('reads counts', () => {
    expect([parseCount('12,300'), parseCount('1.2K'), parseCount('2M'), parseCount('abc')]).toEqual([12300, 1200, 2000000, undefined]);
  });
});
