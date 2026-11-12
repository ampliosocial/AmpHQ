import { describe, expect, it } from 'vitest';
import { summarizeNotes } from './notesSummary';

const review = `CHANNEL TYPE: Founder-led (physician-founder, single on-camera host)

WHAT'S GOOD
• Dr. Example Host is the host in every video
• Heavy, consistent output: 22 chapters

MAIL ANGLE
• Gap: only 70 subs and most videos get 15-90 views
• Soft CTA: offer a sample clip`;

describe('summarizeNotes', () => {
  it('reads the channel type, its detail and the gap line', () => {
    expect(summarizeNotes(review)).toEqual({
      type: 'Founder-led',
      detail: 'physician-founder, single on-camera host',
      line: 'only 70 subs and most videos get 15-90 views',
    });
  });
  it('falls back to the first real line when there is no gap', () => {
    const s = summarizeNotes('CHANNEL TYPE: Company-led\n\nWHAT\'S GOOD\n- Weekly webinars with clients');
    expect(s.type).toBe('Company-led');
    expect(s.detail).toBeNull();
    expect(s.line).toBe('Weekly webinars with clients');
  });
  it('handles plain notes with no channel type', () => {
    expect(summarizeNotes('Called the founder, follow up in March')).toEqual({
      type: null,
      detail: null,
      line: 'Called the founder, follow up in March',
    });
  });
  it('returns nulls for empty notes', () => {
    expect(summarizeNotes('')).toEqual({ type: null, detail: null, line: null });
  });
});
