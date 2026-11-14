import { describe, expect, it } from 'vitest';
import type { Guest } from '@/types/crm';
import { fullOnlyForSet, inSetScope, slimGuest } from './slimGuests';

const lead = (id: string, set_id: string | null): Guest =>
  ({
    id, agency_id: 'a', set_id, name: 'Jane Doe', company: 'Acme', email: 'jane@example.com',
    notes: 'Long YouTube research notes', raw_data: { company_size: '11-50' }, mail_body: 'Hi',
    yt_classification: { tier: 'A', verdict: 'podcast', channelId: 'x' },
  }) as unknown as Guest;

describe('fullOnlyForSet', () => {
  const guests = [lead('1', 'set-a'), lead('2', 'set-b'), lead('3', null)];

  it('keeps the open set in full and sends the rest as summaries', () => {
    const out = fullOnlyForSet(guests, 'set-a');
    expect(out[0]).toBe(guests[0]);
    expect(out[1]._slim).toBe(true);
    expect(out[1].notes).toBe('');
    expect(out[1].raw_data).toBeUndefined();
    expect(out[1].mail_body).toBeUndefined();
    expect(out[1].yt_classification).toEqual({ tier: 'A', verdict: 'podcast' });
    expect(out[2]._slim).toBe(true);
  });

  it('keeps what lists, counts and duplicate checks need', () => {
    const s = slimGuest(guests[1]);
    expect([s.id, s.name, s.company, s.email, s.set_id]).toEqual(['2', 'Jane Doe', 'Acme', 'jane@example.com', 'set-b']);
  });

  it("handles 'unassigned' and 'all'", () => {
    expect(fullOnlyForSet(guests, 'unassigned').map((g) => !!g._slim)).toEqual([true, true, false]);
    expect(fullOnlyForSet(guests, 'all')).toBe(guests);
    expect(inSetScope(guests[2], 'unassigned')).toBe(true);
    expect(inSetScope(guests[0], 'all')).toBe(true);
  });
});
