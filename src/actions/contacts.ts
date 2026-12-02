'use server';

/**
 * Contacts: the Good leads moved from Warm, one contact set per name. Each company shows its Prime POC
 * (Main) and backups, and the people whose emails were found. The sets are Lead Sets underneath, so
 * Find emails and the People tab work on them as before.
 */

import { isUuid } from '@/lib/portalAccess';
import { requireStaff, isMissingTable, fail, type Fail } from '@/lib/radar/server';
import { getPipelineSetGuestsAction } from '@/actions/guests';
import type { Guest } from '@/types/crm';

export interface ContactSet {
  id: string;
  name: string;
  created_at: string;
  companies: number;
  /** Companies with at least one person whose email was found. */
  ready: number;
}

/** Every contact set with its counts, and the companies and people of one set (or of all of them). */
export async function getContactsAction(setId?: string): Promise<{ success: true; sets: ContactSet[]; guests: Guest[] } | Fail> {
  try {
    const { admin, agencyId } = await requireStaff();
    const { data: moved, error } = await admin.from('warm_leads').select('moved_set_id').eq('agency_id', agencyId).not('moved_set_id', 'is', null).limit(20000);
    if (isMissingTable(error)) return { success: true, sets: [], guests: [] };
    if (error) return { success: false, error: error.message };
    const ids = [...new Set(((moved || []) as { moved_set_id: string }[]).map((r) => r.moved_set_id))];
    if (!ids.length) return { success: true, sets: [], guests: [] };

    const [{ data: sets }, { data: rows }] = await Promise.all([
      admin.from('lead_sets').select('id, set_name, created_at').eq('agency_id', agencyId).in('id', ids),
      // Counts from four short columns only
      admin.from('guests').select('set_id, name, company, email').eq('agency_id', agencyId).in('set_id', ids).limit(20000),
    ]);
    const companies = new Map<string, Set<string>>();
    const ready = new Map<string, Set<string>>();
    for (const r of (rows || []) as { set_id: string; name: string; company: string; email: string }[]) {
      const co = (r.company || '').trim().toLowerCase();
      const isPerson = (r.name || '').trim().toLowerCase() !== co;
      if (!isPerson) {
        if (!companies.has(r.set_id)) companies.set(r.set_id, new Set());
        companies.get(r.set_id)!.add(co);
      } else if (r.email) {
        if (!ready.has(r.set_id)) ready.set(r.set_id, new Set());
        ready.get(r.set_id)!.add(co);
      }
    }
    const list: ContactSet[] = ((sets || []) as { id: string; set_name: string; created_at: string }[])
      .map((s) => ({ id: s.id, name: s.set_name, created_at: s.created_at, companies: companies.get(s.id)?.size || 0, ready: ready.get(s.id)?.size || 0 }))
      .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

    let guests: Guest[] = [];
    if (setId === 'all') {
      for (const s of list) guests.push(...(await getPipelineSetGuestsAction('lead', s.id)));
    } else if (setId && isUuid(setId) && ids.includes(setId)) {
      guests = await getPipelineSetGuestsAction('lead', setId);
    }
    return { success: true, sets: list, guests };
  } catch (err) {
    return fail(err);
  }
}
