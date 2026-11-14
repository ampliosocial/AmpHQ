import type { Guest } from '@/types/crm';

/** What a set card in the library shows. */
export interface SetMetric {
  total: number;
  tierA: number;
  tierB: number;
  tierC: number;
  contacted: number;
  meetings: number;
  closed: number;
}

/**
 * Per-set counts for the library: distinct companies, tiers, contacted, meetings and closed.
 * Worked out on the server so the page ships a few numbers per set instead of every lead.
 */
export function computeSetMetrics(guests: Guest[]): Record<string, SetMetric> {
  const stats: Record<string, SetMetric> = {};
  const companies: Record<string, Set<string>> = {};

  const isPersonLead = (g: Guest) => {
    const co = (g.company || '').trim().toLowerCase();
    const name = (g.name || '').trim().toLowerCase();
    return Boolean(name && name !== co);
  };

  for (const g of guests) {
    if (!g.set_id) continue;
    if (!stats[g.set_id]) {
      stats[g.set_id] = { total: 0, tierA: 0, tierB: 0, tierC: 0, contacted: 0, meetings: 0, closed: 0 };
      companies[g.set_id] = new Set<string>();
    }
    if (!isPersonLead(g)) companies[g.set_id].add(g.company?.trim().toLowerCase() || `solo_${g.id}`);

    const tier = g.yt_classification?.tier;
    if (tier === 'A') stats[g.set_id].tierA += 1;
    else if (tier === 'B') stats[g.set_id].tierB += 1;
    else if (tier === 'C') stats[g.set_id].tierC += 1;

    if (g.status === 'contacted' || (g.touches && g.touches.length > 0)) stats[g.set_id].contacted += 1;
    if (g.status === 'meeting') stats[g.set_id].meetings += 1;
    if (g.status === 'closed') stats[g.set_id].closed += 1;
  }

  for (const setId of Object.keys(stats)) {
    if (companies[setId].size > 0) stats[setId].total = companies[setId].size;
  }
  return stats;
}
