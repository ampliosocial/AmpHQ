import { describe, it, expect } from 'vitest';
import { classifyChannel, parseIsoDuration } from './classifier';

describe('YouTube Channel Classifier', () => {
  it('parses ISO durations correctly', () => {
    expect(parseIsoDuration('PT1H23M45S')).toBe(5025);
    expect(parseIsoDuration('PT26M10S')).toBe(1570);
    expect(parseIsoDuration('PT55S')).toBe(55);
  });

  it('classifies channel with "The Something New Show" and multi-signal podcast episodes as Tier A Podcast', () => {
    const result = classifyChannel({
      channelId: 'UC1234567890',
      title: 'The Something New Show',
      description: 'Join Jordan & Mindi as they interview inspiring leaders on marriage and business.',
      subs: 25000,
      videos: [
        {
          title: 'Building a Million Dollar Brand with Dr. John Doe | Ep 45',
          desc: 'In this episode, we sit down with our guest to talk growth and family.',
          published: '2026-09-01T10:00:00Z',
          seconds: 38 * 60, // 38 mins (above 35 min)
        },
        {
          title: 'How to Scale Your Agency with Sarah Connor',
          desc: 'Full interview with Sarah Connor on leadership.',
          published: '2026-09-10T10:00:00Z',
          seconds: 40 * 60, // 40 mins
        },
        {
          title: 'Weekly Advice and Reflections',
          desc: 'Short recap.',
          published: '2026-09-20T10:00:00Z',
          seconds: 15 * 60,
        },
      ],
    });

    expect(result.tier).toBe('A');
    expect(result.verdict).toBe('podcast');
  });

  it('classifies channel with title/description signals even when durations vary as Tier A', () => {
    const result = classifyChannel({
      channelId: 'UC2222222222',
      title: 'Founder Interviews Podcast',
      description: 'Weekly conversations with startup founders. Subscribe on Spotify and Apple podcasts.',
      subs: 15000,
      videos: [
        {
          title: 'Episode 10: Building in Public ft. Alex Rivera',
          desc: 'In today\'s episode, my guest today shares insights. Show notes at site. https://open.spotify.com/show/123',
          published: '2026-09-05T10:00:00Z',
          seconds: 36 * 60,
        },
      ],
    });

    expect(result.tier).toBe('A');
    expect(result.verdict).toBe('podcast');
  });

  it('classifies webinars and series with non-podcast content under 35 min as Tier B', () => {
    const result = classifyChannel({
      channelId: 'UC9999999999',
      title: 'Dev Tech Masterclasses',
      description: 'Educational programming workshops.',
      subs: 10000,
      videos: [
        {
          title: 'React Architecture Webinar & Masterclass',
          desc: 'Deep dive into full stack web development.',
          published: '2026-09-01T10:00:00Z',
          seconds: 22 * 60,
        },
        {
          title: 'Full Stack Workshop Part 2',
          desc: 'Coding session.',
          published: '2026-09-15T10:00:00Z',
          seconds: 18 * 60,
        },
      ],
    });

    expect(result.tier).toBe('B');
  });

  it('classifies podcast/interview series like QLU as Tier A', () => {
    const result = classifyChannel({
      channelId: 'UC_QLU_TEST',
      title: 'QLU.ai',
      description: 'AI for Executive Search',
      subs: 1200,
      videos: [
        {
          title: 'Driving AI Adoption & Leading Digital Transformation with David Baruch (CIO of Spencer Stuart)',
          desc: 'In this episode, we interview David Baruch on executive search.',
          published: '2026-09-01T10:00:00Z',
          seconds: 28 * 60,
        },
        {
          title: 'The Future of AI in Search with Jane Smith | Episode 2',
          desc: 'Full interview with Jane Smith.',
          published: '2026-09-10T10:00:00Z',
          seconds: 32 * 60,
        },
      ],
    });

    expect(result.tier).toBe('A');
    expect(result.verdict).toBe('podcast');
  });

  it('classifies solo DevOps / automation presentations and tutorials without guest interviews as Tier C', () => {
    const result = classifyChannel({
      channelId: 'UC_VERITAS_TEST',
      title: 'Veritas Automata',
      description: 'Trusted Automation and blockchain DevOps pipelines.',
      subs: 500,
      videos: [
        {
          title: 'Truth in Automation - Kubernetes DevOps Pipeline Setup Demo',
          desc: 'Technical walkthrough of Hyperledger Fabric and Rancher K3s.',
          published: '2026-09-01T10:00:00Z',
          seconds: 42 * 60,
        },
        {
          title: 'Automating Transaction Processing Overview',
          desc: 'Architecture overview presentation.',
          published: '2026-09-15T10:00:00Z',
          seconds: 36 * 60,
        },
      ],
    });

    expect(result.tier).toBe('C');
  });

  it('classifies software demo / ERP tutorial channels like ShopXpert as Tier C', () => {
    const result = classifyChannel({
      channelId: 'UC_SHOPXPERT_TEST',
      title: 'ShopXpert ERP',
      description: 'Manufacturing software and ERP solution.',
      subs: 800,
      videos: [
        {
          title: 'ShopXpert | Supplier Module with Customer Portals',
          desc: 'Walkthrough of supplier module features and tracking.',
          published: '2026-09-01T10:00:00Z',
          seconds: 14 * 60,
        },
        {
          title: 'Discover ShopXpert: The Future of Productivity with Real-time Tracking',
          desc: 'Module overview and workstation setup demo.',
          published: '2026-09-10T10:00:00Z',
          seconds: 10 * 60,
        },
        {
          title: 'XpertTrack – Machine Monitoring Made Simple',
          desc: 'Tutorial on live runtime data.',
          published: '2026-09-20T10:00:00Z',
          seconds: 8 * 60,
        },
      ],
    });

    expect(result.tier).toBe('C');
  });

  it('classifies shorts-only or miscellaneous clips as Tier C', () => {
    const result = classifyChannel({
      channelId: 'UC0000000000',
      title: 'Quick Viral Clips',
      description: 'Entertainment clips.',
      subs: 5000,
      videos: [
        {
          title: 'Funny reaction moment #shorts',
          desc: 'Check this out',
          published: '2026-09-01T10:00:00Z',
          seconds: 45,
        },
      ],
    });

    expect(result.tier).toBe('C');
  });
});
