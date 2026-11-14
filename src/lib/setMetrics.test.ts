import { describe, expect, it } from 'vitest';
import type { Guest } from '@/types/crm';
import { computeSetMetrics } from './setMetrics';

const g = (o: Record<string, unknown>) => ({ id: String(Math.random()), name: '', company: '', touches: [], ...o }) as unknown as Guest;

describe('computeSetMetrics', () => {
  it('counts distinct companies, tiers and outreach per set', () => {
    const m = computeSetMetrics([
      g({ set_id: 's1', company: 'Acme', name: 'Acme', yt_classification: { tier: 'A' } }),
      g({ set_id: 's1', company: 'Acme', name: 'Acme', yt_classification: { tier: 'B' } }),
      g({ set_id: 's1', company: 'Beta', name: 'Beta', status: 'meeting', touches: ['x'] }),
      g({ set_id: 's1', company: 'Beta', name: 'Jane Doe', yt_classification: { tier: 'C' }, status: 'closed' }),
      g({ set_id: 's2', company: 'Zed', name: 'Zed', status: 'contacted' }),
      g({ company: 'No set', name: 'No set' }),
    ]);
    expect(m.s1).toEqual({ total: 2, tierA: 1, tierB: 1, tierC: 1, contacted: 1, meetings: 1, closed: 1 });
    expect(m.s2.total).toBe(1);
    expect(m.s2.contacted).toBe(1);
    expect(Object.keys(m)).toEqual(['s1', 's2']);
  });

  it('shows 0 companies for a set that only has people rows', () => {
    expect(computeSetMetrics([g({ set_id: 's', company: 'Acme', name: 'Jane Doe' })]).s.total).toBe(0);
  });
});
