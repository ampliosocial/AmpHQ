import { describe, it, expect } from 'vitest';
import { scoreChannel, DEFAULT_ICP_SETTINGS, type ChannelFacts } from './icpScore';

const NOW = new Date('2026-11-12T00:00:00Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();
const weekly = (titles: string[]) => titles.map((title, i) => ({ title, published_at: daysAgo(3 + i * 7) }));

const base: ChannelFacts = {
  title: '',
  description: '',
  keywords: '',
  subscriberCount: null,
  videoCount: null,
  viewCount: null,
  publishedAt: daysAgo(900),
  declaredCountry: null,
  website: null,
  recentVideos: [],
};

describe('scoreChannel: your qualification examples', () => {
  it('A: a SaaS founder with 500 subscribers, a real website and a named founder is a strong prospect', () => {
    const r = scoreChannel(
      {
        ...base,
        title: 'Acme CRM',
        description:
          "I'm Jane Doe, founder of Acme, a SaaS CRM software company for small teams. Book a demo at https://acme.io. Based in Austin, Texas.",
        subscriberCount: 500,
        videoCount: 40,
        viewCount: 9000,
        declaredCountry: 'US',
        website: 'https://acme.io',
        recentVideos: weekly(['SaaS growth podcast ep 12', 'Founder Q&A', 'Pricing your software', 'Customer stories']),
      },
      DEFAULT_ICP_SETTINGS,
      NOW
    );
    expect(r.score).toBeGreaterThanOrEqual(80);
    expect(r.category).toBe('high');
    expect(r.founder).toEqual({ name: 'Jane Doe', title: 'Founder', status: 'Likely', evidence: expect.stringContaining('Jane Doe') });
    expect(r.company.status).toBe('Likely');
    expect(r.industry).toBe('SaaS / Software');
    expect(r.country).toEqual({ value: 'US', status: 'Likely' });
  });

  it('B: a lifestyle creator with 30,000 subscribers and no business is rejected, whatever the subscriber count', () => {
    const r = scoreChannel(
      {
        ...base,
        title: 'Sunny Days Vlog',
        description: 'Daily vlog, travel vlog and makeup routines. Love you all!',
        subscriberCount: 30_000,
        videoCount: 300,
        viewCount: 5_000_000,
        declaredCountry: 'US',
        recentVideos: weekly(['My morning routine vlog', 'Bali travel vlog', 'Makeup haul']),
      },
      DEFAULT_ICP_SETTINGS,
      NOW
    );
    expect(r.category).toBe('rejected');
    expect(r.rejectionReasons.join(' ')).toMatch(/entertainment|lifestyle|creator/i);
    expect(r.company.status).toBe('Not Found');
  });

  it('C: a marketing agency with a website but no identifiable founder goes to manual review, not rejection', () => {
    const r = scoreChannel(
      {
        ...base,
        title: 'Brightline Marketing Agency',
        description: 'We help B2B brands grow. Our agency offers content marketing services for clients. https://brightline.agency',
        subscriberCount: 1200,
        videoCount: 25,
        viewCount: 15000,
        website: 'https://brightline.agency',
        recentVideos: weekly(['Content marketing tips', 'B2B lead generation']),
      },
      DEFAULT_ICP_SETTINGS,
      NOW
    );
    expect(['review', 'potential']).toContain(r.category);
    expect(r.founder.status).toBe('Not Found');
    expect(r.missing).toContain('Founder or decision-maker name');
    expect(r.industry).toBe('Marketing / Agency');
  });

  it('D: a US business with an active channel and educational content scores strongly', () => {
    const r = scoreChannel(
      {
        ...base,
        title: 'Summit Recruiting',
        description:
          'Summit Recruiting is a recruitment firm in Chicago. Hosted by Mark Lee, CEO of Summit Recruiting. We help companies hire sales talent. https://summitrecruiting.com',
        subscriberCount: 2100,
        videoCount: 60,
        viewCount: 30000,
        declaredCountry: 'US',
        website: 'https://summitrecruiting.com',
        recentVideos: weekly(['How to hire your first SDR | Ep 31', 'Recruiting podcast: interview tips', 'Hiring guide', 'Salary trends']),
      },
      DEFAULT_ICP_SETTINGS,
      NOW
    );
    expect(r.score).toBeGreaterThanOrEqual(65);
    expect(['high', 'potential']).toContain(r.category);
    expect(r.founder.name).toBe('Mark Lee');
    expect(r.founder.title).toBe('CEO');
  });
});

describe('scoreChannel: honesty about what YouTube data can show', () => {
  it('never claims video quality from metadata', () => {
    const r = scoreChannel({ ...base, title: 'Any channel', videoCount: 30, subscriberCount: 100, viewCount: 1000 }, DEFAULT_ICP_SETTINGS, NOW);
    expect(r.productionOpportunity).toMatch(/quality not verified/i);
  });

  it('keeps country as Unknown when nothing states it, and never treats it as verified', () => {
    const r = scoreChannel({ ...base, title: 'Acme' }, DEFAULT_ICP_SETTINGS, NOW);
    expect(r.country).toEqual({ value: null, status: 'Unknown' });
  });

  it('scores each criterion within its weight and adds up to the total', () => {
    const r = scoreChannel({ ...base, title: 'Acme', website: 'https://acme.io' }, DEFAULT_ICP_SETTINGS, NOW);
    for (const c of r.breakdown) {
      expect(c.score).toBeGreaterThanOrEqual(0);
      expect(c.score).toBeLessThanOrEqual(c.max);
    }
    expect(r.breakdown.reduce((n, c) => n + c.score, 0)).toBe(r.score);
    expect(r.breakdown.map((c) => c.max).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('uses changed weights and thresholds', () => {
    const settings = {
      ...DEFAULT_ICP_SETTINGS,
      weights: { business: 50, industry: 10, activity: 10, opportunity: 10, maturity: 10, geography: 10 },
    };
    const r = scoreChannel({ ...base, title: 'Acme', website: 'https://acme.io' }, settings, NOW);
    expect(r.breakdown.find((c) => c.key === 'business')?.max).toBe(50);
  });
});

describe('scoreChannel: rules learned from the first real run', () => {
  it('rejects clip, fan and compilation channels', () => {
    const r = scoreChannel(
      { ...base, title: 'Onyx Clips', description: 'An independent podcast clipping channel. We share selected moments from podcasts. https://onyx.example', website: 'https://onyx.example', videoCount: 48, subscriberCount: 114, recentVideos: weekly(['Best moments']) },
      DEFAULT_ICP_SETTINGS,
      NOW
    );
    expect(r.category).toBe('rejected');
    expect(r.rejectionReasons.join(' ')).toMatch(/clip|fan/i);
  });

  it('rejects channels far bigger than your seeds (media brands, celebrities)', () => {
    const facts = { ...base, title: 'The Diary Of A CEO', description: 'Business podcast with founders.', subscriberCount: 21_900_000, videoCount: 953, recentVideos: weekly(['Founder interview']) };
    const r = scoreChannel({ ...facts, maxSubscribers: 86_000 }, DEFAULT_ICP_SETTINGS, NOW);
    expect(r.category).toBe('rejected');
    expect(r.rejectionReasons.join(' ')).toMatch(/bigger than your seed/i);
    // Without a seed-based ceiling, size alone never rejects.
    expect(scoreChannel(facts, DEFAULT_ICP_SETTINGS, NOW).rejectionReasons.join(' ')).not.toMatch(/bigger/i);
  });
});
