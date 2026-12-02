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
  /** The person who made it, or a super admin: may delete it. */
  can_manage: boolean;
}

/** Every contact set with its counts, and the companies and people of one set (or of all of them). */
export async function getContactsAction(setId?: string): Promise<{ success: true; sets: ContactSet[]; guests: Guest[] } | Fail> {
  try {
    const { admin, agencyId, userId, role } = await requireStaff();
    const { data: moved, error } = await admin.from('warm_leads').select('moved_set_id').eq('agency_id', agencyId).not('moved_set_id', 'is', null).limit(20000);
    if (isMissingTable(error)) return { success: true, sets: [], guests: [] };
    if (error) return { success: false, error: error.message };
    const ids = [...new Set(((moved || []) as { moved_set_id: string }[]).map((r) => r.moved_set_id))];
    if (!ids.length) return { success: true, sets: [], guests: [] };

    const [{ data: sets }, { data: rows }] = await Promise.all([
      admin.from('lead_sets').select('id, set_name, created_at, created_by').eq('agency_id', agencyId).in('id', ids),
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
    const list: ContactSet[] = ((sets || []) as { id: string; set_name: string; created_at: string; created_by: string | null }[])
      .map((s) => ({ id: s.id, name: s.set_name, created_at: s.created_at, companies: companies.get(s.id)?.size || 0, ready: ready.get(s.id)?.size || 0, can_manage: role === 'super_admin' || !s.created_by || s.created_by === userId }))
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

const LOCKED = '("ongoing","edited")';

/** Is this lead set a contact set of this agency (made by Move to Contacts)? */
async function isContactSet(admin: Awaited<ReturnType<typeof requireStaff>>['admin'], agencyId: string, setId: string) {
  const { data } = await admin.from('warm_leads').select('id').eq('agency_id', agencyId).eq('moved_set_id', setId).limit(1);
  return Boolean(data?.length);
}

/**
 * Delete a contact set: its companies and people go, and the Warm leads it came from can be moved again
 * (they keep their rating, notes and Prime POC). People already in outreach (ongoing or edited) are kept,
 * just taken out of the set, as Lead Sets does. Only the person who made it, or a super admin.
 */
export async function deleteContactSetAction(setId: string): Promise<{ success: true } | Fail> {
  try {
    if (!isUuid(setId)) return { success: false, error: 'Unknown set.' };
    const { admin, agencyId, userId, role } = await requireStaff();
    const { data: set } = await admin.from('lead_sets').select('id, created_by').eq('agency_id', agencyId).eq('id', setId).maybeSingle();
    if (!set || !(await isContactSet(admin, agencyId, setId))) return { success: false, error: 'This contact set was not found.' };
    if (role !== 'super_admin' && set.created_by && set.created_by !== userId) return { success: false, error: 'Only the person who made this set can delete it.' };
    const del = await admin.from('guests').delete().eq('agency_id', agencyId).eq('set_id', setId).not('status', 'in', LOCKED);
    if (del.error) return { success: false, error: del.error.message };
    await admin.from('guests').update({ set_id: null, set_name: '', set_number: null }).eq('agency_id', agencyId).eq('set_id', setId);
    await admin.from('warm_leads').update({ moved_set_id: null, stage: 'new', updated_at: new Date().toISOString() }).eq('agency_id', agencyId).eq('moved_set_id', setId);
    const { error } = await admin.from('lead_sets').delete().eq('agency_id', agencyId).eq('id', setId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return fail(err);
  }
}

/**
 * Remove companies from a contact set: each company row and the people found for it. Their Warm leads can be
 * moved again. People already in outreach (ongoing or edited) are kept.
 */
export async function removeContactCompaniesAction(setId: string, companyGuestIds: string[]): Promise<{ success: true; removed: number } | Fail> {
  try {
    if (!isUuid(setId) || !Array.isArray(companyGuestIds) || !companyGuestIds.length || companyGuestIds.length > 500 || !companyGuestIds.every(isUuid)) {
      return { success: false, error: 'Nothing to remove.' };
    }
    const { admin, agencyId } = await requireStaff();
    if (!(await isContactSet(admin, agencyId, setId))) return { success: false, error: 'This contact set was not found.' };
    const { data: cos } = await admin.from('guests').select('id, company, youtube').eq('agency_id', agencyId).eq('set_id', setId).in('id', companyGuestIds);
    const rows = (cos || []) as { id: string; company: string | null; youtube: string | null }[];
    if (!rows.length) return { success: false, error: 'Those companies are not in this set.' };
    const names = [...new Set(rows.map((r) => (r.company || '').trim()).filter(Boolean))];
    const { error } = await admin.from('guests').delete().eq('agency_id', agencyId).eq('set_id', setId).in('id', rows.map((r) => r.id)).not('status', 'in', LOCKED);
    if (error) return { success: false, error: error.message };
    if (names.length) await admin.from('guests').delete().eq('agency_id', agencyId).eq('set_id', setId).in('company', names).not('status', 'in', LOCKED);
    const yts = rows.map((r) => r.youtube).filter(Boolean) as string[];
    if (yts.length) {
      await admin.from('warm_leads').update({ moved_set_id: null, stage: 'new', updated_at: new Date().toISOString() }).eq('agency_id', agencyId).eq('moved_set_id', setId).in('youtube', yts);
    }
    return { success: true, removed: rows.length };
  } catch (err) {
    return fail(err);
  }
}
