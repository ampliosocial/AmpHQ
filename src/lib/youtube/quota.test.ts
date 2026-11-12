import { describe, expect, it, vi } from 'vitest';

vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('@/lib/portalAccess', () => ({ getAdminClient: () => null }));

import { youtubeQuotaDay, youtubeUnitCost, youtubeUsageProvider } from './quota';

describe('youtube usage row per key', () => {
  it('gives each key its own row and never stores the key', () => {
    const a = youtubeUsageProvider('key-one');
    const b = youtubeUsageProvider('key-two');
    expect(a).not.toBe(b);
    expect(a).toBe(youtubeUsageProvider('key-one'));
    expect(a).toMatch(/^youtube:[0-9a-f]{10}$/);
    expect(a).not.toContain('key-one');
  });
});

describe('youtube quota', () => {
  it('charges 100 for search and 1 for everything else', () => {
    expect(youtubeUnitCost('search')).toBe(100);
    expect(youtubeUnitCost('channels')).toBe(1);
    expect(youtubeUnitCost('playlistItems')).toBe(1);
    expect(youtubeUnitCost('videos')).toBe(1);
  });
  it('uses the Pacific day, when Google resets the quota', () => {
    // 07:00 UTC on Nov 12 is still Nov 11 in California (UTC-8)
    expect(youtubeQuotaDay(new Date('2026-11-12T07:00:00Z'))).toBe('2026-11-11');
    expect(youtubeQuotaDay(new Date('2026-11-12T09:00:00Z'))).toBe('2026-11-12');
  });
});
