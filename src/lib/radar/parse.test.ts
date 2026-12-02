import { describe, expect, it } from 'vitest';
import { channelKey, daysFromAgo, parseRadarRows, safeUrl, RADAR_EXPORT_HEADINGS } from './parse';

const HEAD = RADAR_EXPORT_HEADINGS;
const row = (o: Record<string, unknown>) => HEAD.map((h) => (h in o ? o[h] : ''));

describe('parseRadarRows', () => {
  it('reads the Feelz Bot Radar export columns', () => {
    const r = parseRadarRows([
      HEAD,
      row({
        '#': 1, 'Channel name': 'Wisdom Partners', 'Company (from website)': 'Wisdom Partners', 'Channel type': 'Company',
        'Channel link': 'https://www.youtube.com/@wisdompartners', Tier: 'A', Score: 90, Format: 'Podcast', Country: 'US',
        Subscribers: 95, 'Total videos uploaded': 278, 'Recent long-form videos': 13, 'Recent Shorts': 47, 'Shorts share': '78%',
        'Average length (min)': 37.6, 'Upload rhythm': 'weekly', 'Last upload': 'Today', Website: 'https://wisdompartners.llc',
        LinkedIn: 'https://www.linkedin.com/company/wisdom-partners', 'Why it fits': 'Country US; Podcast format',
      }),
    ]);
    expect(r.recognised).toBe(true);
    expect(r.channels).toHaveLength(1);
    const c = r.channels[0];
    expect(c).toMatchObject({
      name: 'Wisdom Partners', kind: 'company', tier: 'A', score: 90, subscribers: 95, total_videos: 278, long_n: 13,
      shorts_n: 47, median_minutes: 37.6, rhythm: 'weekly', latest_days: 0, website: 'https://wisdompartners.llc',
      channel_key: 'youtube.com/@wisdompartners',
    });
    expect(c.extra.why_it_fits).toBe('Country US; Podcast format');
    expect(c.extra.shorts_share).toBe('78%');
  });

  it('keeps one row per channel, skips rows without a link, and maps odd types to unclear', () => {
    const r = parseRadarRows([
      HEAD,
      row({ 'Channel name': 'A', 'Channel link': 'https://youtube.com/@a/videos', 'Channel type': 'weird' }),
      row({ 'Channel name': 'A again', 'Channel link': 'https://www.youtube.com/@a' }),
      row({ 'Channel name': 'No link' }),
      row({}),
    ]);
    expect(r.channels).toHaveLength(1);
    expect(r.channels[0].name).toBe('A again');
    expect(r.skipped).toBe(1);
    expect(parseRadarRows([HEAD, row({ 'Channel name': 'X', 'Channel link': 'https://youtube.com/@x', 'Channel type': 'weird' })]).channels[0].kind).toBe('unclear');
  });

  it('says when the sheet is not a Radar export', () => {
    expect(parseRadarRows([['Company', 'Website'], ['Acme', 'acme.com']]).recognised).toBe(false);
  });
});

describe('helpers', () => {
  it('keeps only web links', () => {
    expect(safeUrl('javascript:alert(1)')).toBe('');
    expect(safeUrl('acme.com')).toBe('https://acme.com');
    expect(safeUrl('https://acme.com/')).toBe('https://acme.com');
  });
  it('turns "ago" text into days', () => {
    expect(daysFromAgo('Today')).toBe(0);
    expect(daysFromAgo('Yesterday')).toBe(1);
    expect(daysFromAgo('12 days ago')).toBe(12);
    expect(daysFromAgo('2 months ago')).toBe(61);
    expect(daysFromAgo('')).toBeNull();
  });
  it('makes one key per channel', () => {
    expect(channelKey('https://www.youtube.com/@A/shorts')).toBe('youtube.com/@a');
    expect(channelKey('https://m.youtube.com/channel/UC123/')).toBe('youtube.com/channel/uc123');
  });
});
