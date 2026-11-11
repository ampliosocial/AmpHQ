import { describe, it, expect } from 'vitest';
import { buildSeedThemes, planSearches, seedFormatWord, DEFAULT_INDUSTRY_QUERIES } from './seedThemes';

const seeds = [
  {
    title: 'The Slow Pitch Sales Podcast',
    description: 'A B2B sales podcast for founders who sell. New episodes weekly.',
    keywords: 'sales podcast b2b',
    videoTitles: ['Cold calling for founders | Ep 12', 'How B2B sales teams close'],
  },
  {
    title: 'The Closing Time Podcast',
    description: 'A sales podcast with B2B sales leaders on closing deals.',
    keywords: '',
    videoTitles: ['Closing big deals with a SaaS founder'],
  },
  {
    title: 'Office Hours with Kuldeep Madan',
    description: 'Founder office hours on growth and B2B sales for startups.',
    keywords: 'founder startups',
    videoTitles: ['Pricing for early startups'],
  },
];

describe('buildSeedThemes', () => {
  it('finds themes shared by several seed channels, strongest first', () => {
    const themes = buildSeedThemes(seeds);
    const terms = themes.map((t) => t.term);
    expect(terms[0]).toBe('b2b sales');
    expect(terms).toContain('sales podcast');
    expect(terms).toContain('founder');
    // Words from only one channel, and filler words, are not themes.
    expect(terms).not.toContain('pricing');
    expect(terms).not.toContain('with');
    expect(terms).not.toContain('episodes');
  });

  it('returns nothing without seeds', () => {
    expect(buildSeedThemes([])).toEqual([]);
  });
});

describe('planSearches', () => {
  it('puts seed themes first, then industry searches, and skips recent repeats', () => {
    const themes = buildSeedThemes(seeds);
    const plan = planSearches(themes, {
      industryQueries: ['SaaS founder podcast', 'marketing agency podcast'],
      recentQueries: ['b2b sales podcast'],
      limit: 6,
    });
    expect(plan.length).toBeLessThanOrEqual(6);
    expect(plan[0].type).toBe('seed_theme');
    expect(plan.map((p) => p.query.toLowerCase())).not.toContain('b2b sales podcast');
    expect(plan.some((p) => p.type === 'industry' && p.query === 'SaaS founder podcast')).toBe(true);
    // No duplicates.
    expect(new Set(plan.map((p) => p.query.toLowerCase())).size).toBe(plan.length);
  });

  it('falls back to the industry list when there are no seeds', () => {
    const plan = planSearches([], { industryQueries: DEFAULT_INDUSTRY_QUERIES, recentQueries: [], limit: 3 });
    expect(plan).toHaveLength(3);
    expect(plan.every((p) => p.type === 'industry')).toBe(true);
  });
});

describe('seedFormatWord', () => {
  it('spots that most seeds are podcasts and adds it to seed searches', () => {
    expect(seedFormatWord(seeds)).toBe('podcast');
    const plan = planSearches(buildSeedThemes(seeds), { industryQueries: [], recentQueries: [], limit: 3, formatWord: 'podcast' });
    expect(plan.every((p) => p.query.includes('podcast'))).toBe(true);
  });
});
