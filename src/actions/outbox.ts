'use server';

/**
 * Outbox: people from Contacts whose email was found, each with a 5-email sequence (4 follow-ups, the last a
 * breakup), written by Claude (YT outreach skill), pasted, or typed, then approved and exported for Oppora.
 * Rows are copies: Contacts deletes never remove written emails.
 */

import { isUuid, type AdminClient } from '@/lib/portalAccess';
import { requireStaff, isMissingTable, fail, type Fail } from '@/lib/radar/server';
import { getPipelineSetGuestsAction } from '@/actions/guests';
import { groupContacts } from '@/lib/contacts/group';
import {
  OUTBOX_FULL_COLUMNS,
  OUTBOX_LIST_COLUMNS,
  emailColumns,
  missingParts,
  splitName,
  statusFor,
  toFull,
  type OutboxPerson,
  type OutboxPersonFull,
  type OutboxSet,
  type OutboxStatus,
} from '@/lib/outbox/shared';

const NOT_READY = 'Outbox is not set up yet: run supabase/outbox.sql in Supabase once.';
const MAX_IDS = 500;
const now = () => new Date().toISOString();
const PAGE = 1000;

/** Reads every row past Supabase's 1,000-row cap, a page at a time (the query must have a stable order). */
async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string; code?: string } | null }>, max = 20000) {
  const out: T[] = [];
  for (let from = 0; from < max; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) return { rows: out, error };
    out.push(...((data || []) as T[]));
    if (!data || data.length < PAGE) break;
  }
  return { rows: out, error: null };
}

async function teamNames(admin: AdminClient, agencyId: string) {
  const { data } = await admin.from('profiles').select('id, full_name').eq('agency_id', agencyId);
  return new Map(((data || []) as { id: string; full_name: string | null }[]).map((p) => [p.id, p.full_name || 'Unnamed']));
}

/** Every Outbox set, newest first, with how many people are written and approved. */
export async function getOutboxSetsAction(): Promise<{ success: true; sets: OutboxSet[]; ready: boolean } | Fail> {
  try {
    const { admin, agencyId, userId, role } = await requireStaff();
    const { data: sets, error } = await admin.from('outbox_sets').select('id, name, created_at, created_by').eq('agency_id', agencyId).order('created_at', { ascending: false });
    if (isMissingTable(error)) return { success: true, sets: [], ready: false };
    if (error) return { success: false, error: error.message };
    const { rows, error: e2 } = await readAll<{ set_id: string; status: string }>((a, b) =>
      admin.from('outbox_people').select('set_id, status').eq('agency_id', agencyId).order('id').range(a, b)
    , 100000);
    if (e2) return { success: false, error: e2.message };
    const count = new Map<string, { people: number; written: number; approved: number }>();
    for (const r of rows) {
      const c = count.get(r.set_id) || { people: 0, written: 0, approved: 0 };
      c.people++;
      if (r.status === 'written') c.written++;
      if (r.status === 'approved') c.approved++;
      count.set(r.set_id, c);
    }
    const names = await teamNames(admin, agencyId);
    return {
      success: true,
      ready: true,
      sets: ((sets || []) as { id: string; name: string; created_at: string; created_by: string | null }[]).map((s) => ({
        ...s,
        created_by_name: (s.created_by && names.get(s.created_by)) || '',
        ...(count.get(s.id) || { people: 0, written: 0, approved: 0 }),
        can_manage: role === 'super_admin' || !s.created_by || s.created_by === userId,
      })),
    };
  } catch (err) {
    return fail(err);
  }
}

/** One set and its people (without email bodies). */
export async function getOutboxSetAction(setId: string): Promise<{ success: true; set: { id: string; name: string; created_at: string }; people: OutboxPerson[] } | Fail> {
  try {
    if (!isUuid(setId)) return { success: false, error: 'Unknown set.' };
    const { admin, agencyId } = await requireStaff();
    const { data: set, error } = await admin.from('outbox_sets').select('id, name, created_at').eq('agency_id', agencyId).eq('id', setId).maybeSingle();
    if (isMissingTable(error)) return { success: false, error: NOT_READY };
    if (!set) return { success: false, error: 'This Outbox set was not found.' };
    const { rows: people, error: e2 } = await readAll<OutboxPerson>((a, b) =>
      admin.from('outbox_people').select(OUTBOX_LIST_COLUMNS).eq('agency_id', agencyId).eq('set_id', setId).order('position').order('id').range(a, b)
    );
    if (e2) return { success: false, error: e2.message };
    return { success: true, set, people };
  } catch (err) {
    return fail(err);
  }
}

/** People with their notes and 5 emails: one person when opened, or many for export (up to 2,000). */
export async function getOutboxPeopleFullAction(ids: string[]): Promise<{ success: true; people: OutboxPersonFull[] } | Fail> {
  try {
    if (!Array.isArray(ids) || !ids.length || ids.length > 2000 || !ids.every(isUuid)) return { success: false, error: 'Nothing to load.' };
    const { admin, agencyId } = await requireStaff();
    // All batches at once (not one after another): an export of hundreds of people is one wait, not ten
    const chunks: string[][] = [];
    for (let i = 0; i < ids.length; i += 150) chunks.push(ids.slice(i, i + 150));
    const res = await Promise.all(chunks.map((c) => admin.from('outbox_people').select(OUTBOX_FULL_COLUMNS).eq('agency_id', agencyId).in('id', c)));
    const bad = res.find((r) => r.error);
    if (bad?.error) return { success: false, error: bad.error.message };
    const out = res.flatMap((r) => ((r.data || []) as unknown as Record<string, unknown>[]).map(toFull));
    const order = new Map(ids.map((id, i) => [id, i]));
    return { success: true, people: out.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)) };
  } catch (err) {
    return fail(err);
  }
}

/** Every person of a set with notes and emails (for Claude and for export). */
export async function getOutboxSetFullAction(setId: string): Promise<{ success: true; people: OutboxPersonFull[] } | Fail> {
  try {
    if (!isUuid(setId)) return { success: false, error: 'Unknown set.' };
    const { admin, agencyId } = await requireStaff();
    // Count first, then read every page of 200 at once (full rows carry notes and 10 email fields)
    const { count, error: ce } = await admin.from('outbox_people').select('id', { count: 'exact', head: true }).eq('agency_id', agencyId).eq('set_id', setId);
    if (isMissingTable(ce)) return { success: false, error: NOT_READY };
    if (ce) return { success: false, error: ce.message };
    const pages = Math.min(Math.ceil((count || 0) / 200), 100);
    const res = await Promise.all(
      Array.from({ length: pages }, (_, i) =>
        admin.from('outbox_people').select(OUTBOX_FULL_COLUMNS).eq('agency_id', agencyId).eq('set_id', setId).order('position').order('id').range(i * 200, i * 200 + 199)
      )
    );
    const bad = res.find((r) => r.error);
    if (bad?.error) return { success: false, error: bad.error.message };
    return { success: true, people: res.flatMap((r) => ((r.data || []) as unknown as Record<string, unknown>[]).map(toFull)) };
  } catch (err) {
    return fail(err);
  }
}

/** How many people of a contact set (or of some of its companies) are ready to send, and how many are already in Outbox. */
export async function getOutboxReadyAction(contactSetId: string): Promise<{ success: true; inOutbox: string[]; ready: boolean } | Fail> {
  try {
    if (!isUuid(contactSetId)) return { success: false, error: 'Unknown set.' };
    const { admin, agencyId } = await requireStaff();
    const { rows, error } = await readAll<{ guest_id: string | null }>((a, b) =>
      admin.from('outbox_people').select('guest_id').eq('agency_id', agencyId).eq('contact_set_id', contactSetId).order('id').range(a, b)
    );
    if (isMissingTable(error)) return { success: true, inOutbox: [], ready: false };
    if (error) return { success: false, error: error.message };
    return { success: true, ready: true, inOutbox: rows.map((r) => r.guest_id).filter(Boolean) as string[] };
  } catch (err) {
    return fail(err);
  }
}

/**
 * Send to Outbox: the people of a contact set (or of the ticked companies) whose email was found are copied
 * into an Outbox set (made, or added to when one has the same name). People already in Outbox are skipped.
 * Names, emails and links are read here from the contact set, never taken from the browser.
 */
export async function sendToOutboxAction(
  contactSetId: string,
  setName: string,
  companyGuestIds?: string[]
): Promise<{ success: true; setId: string; added: number; already: number; noEmail: number } | Fail> {
  try {
    const name = String(setName || '').trim().slice(0, 120);
    if (!isUuid(contactSetId) || !name) return { success: false, error: 'Type a name for the Outbox set.' };
    if (companyGuestIds && (!Array.isArray(companyGuestIds) || companyGuestIds.length > MAX_IDS || !companyGuestIds.every(isUuid))) {
      return { success: false, error: 'Tick up to 500 companies.' };
    }
    const { admin, agencyId, userId } = await requireStaff();
    const { data: isContact } = await admin.from('warm_leads').select('id').eq('agency_id', agencyId).eq('moved_set_id', contactSetId).limit(1);
    if (!isContact?.length) return { success: false, error: 'This contact set was not found.' };
    const probe = await admin.from('outbox_sets').select('id').limit(1);
    if (isMissingTable(probe.error)) return { success: false, error: NOT_READY };

    const guests = await getPipelineSetGuestsAction('lead', contactSetId);
    const only = companyGuestIds ? new Set(companyGuestIds) : null;
    const companies = groupContacts(guests).filter((c) => !only || only.has(c.guest.id));
    const candidates = companies.flatMap((c) =>
      c.people
        .filter((p) => p.email && p.guestId)
        .map((p) => ({ c, p }))
    );
    const noEmail = companies.reduce((n, c) => n + c.people.filter((p) => !p.email).length, 0);

    // Who is already in Outbox, asked 200 at a time so the request stays short
    const inOutbox = new Set<string>();
    const ids = candidates.map((x) => x.p.guestId!);
    for (let i = 0; i < ids.length; i += 200) {
      const { data: have, error: he } = await admin.from('outbox_people').select('guest_id').eq('agency_id', agencyId).in('guest_id', ids.slice(i, i + 200));
      if (he) return { success: false, error: he.message };
      for (const r of (have || []) as { guest_id: string }[]) inOutbox.add(r.guest_id);
    }
    const fresh = candidates.filter((x) => !inOutbox.has(x.p.guestId!));

    let setId = '';
    const { data: same } = await admin.from('outbox_sets').select('id').eq('agency_id', agencyId).eq('name', name).limit(1);
    if (same?.length) setId = same[0].id;
    else {
      if (!fresh.length) return { success: false, error: candidates.length ? 'Everyone with an email here is already in Outbox.' : 'Nobody here has an email yet. Find people first.' };
      const { data: made, error } = await admin.from('outbox_sets').insert({ agency_id: agencyId, name, created_by: userId }).select('id').single();
      if (error || !made) return { success: false, error: error?.message || 'Could not make the Outbox set.' };
      setId = made.id;
    }
    const { data: last } = await admin.from('outbox_people').select('position').eq('agency_id', agencyId).eq('set_id', setId).order('position', { ascending: false }).limit(1);
    let pos = ((last?.[0] as { position?: number } | undefined)?.position || 0) + 1;
    const rows = fresh.map(({ c, p }) => {
      const n = splitName(p.name);
      return {
        agency_id: agencyId,
        set_id: setId,
        guest_id: p.guestId,
        contact_set_id: contactSetId,
        position: pos++,
        company: c.company,
        website: c.guest.website || '',
        youtube: c.guest.youtube || '',
        company_linkedin: c.guest.linkedin || '',
        person: p.name,
        first_name: n.first,
        last_name: n.last,
        designation: p.title || '',
        email: p.email,
        email_status: p.status === 'risky' ? 'Risky' : 'Verified',
        linkedin: p.linkedin || '',
        is_prime_poc: p.role === 'main',
        notes: String(c.guest.notes || '').slice(0, 20000),
      };
    });
    for (let i = 0; i < rows.length; i += 200) {
      const { error } = await admin.from('outbox_people').insert(rows.slice(i, i + 200));
      if (error) return { success: false, error: error.message };
    }
    await admin.from('outbox_sets').update({ updated_at: now() }).eq('id', setId);
    return { success: true, setId, added: rows.length, already: candidates.length - fresh.length, noEmail };
  } catch (err) {
    return fail(err);
  }
}

export interface OutboxSaveItem {
  id: string;
  subjects?: string[];
  bodies?: string[];
}

/**
 * Save emails for many people (Claude, Paste emails, or the editor). Approved people are left alone unless
 * `redo` (the editor always passes it). Status becomes Written once all 5 subjects and 5 emails are filled.
 */
export async function saveOutboxEmailsAction(
  items: OutboxSaveItem[],
  opts: { redo?: boolean } = {}
): Promise<{ success: true; saved: number; results: { id: string; ok: boolean; status?: OutboxStatus; missing?: string[]; error?: string }[] } | Fail> {
  try {
    if (!Array.isArray(items) || !items.length || items.length > 200) return { success: false, error: 'Send 1 to 200 people at a time.' };
    if (!items.every((x) => x && isUuid(x.id))) return { success: false, error: 'Every item needs the person id.' };
    const { admin, agencyId } = await requireStaff();
    const { data: current, error } = await admin.from('outbox_people').select(OUTBOX_FULL_COLUMNS).eq('agency_id', agencyId).in('id', items.map((x) => x.id));
    if (isMissingTable(error)) return { success: false, error: NOT_READY };
    if (error) return { success: false, error: error.message };
    const byId = new Map(((current || []) as unknown as Record<string, unknown>[]).map((r) => [String(r.id), toFull(r)]));
    const results: { id: string; ok: boolean; status?: OutboxStatus; missing?: string[]; error?: string }[] = [];
    let saved = 0;
    for (const it of items) {
      const p = byId.get(it.id);
      if (!p) {
        results.push({ id: it.id, ok: false, error: 'Not found' });
        continue;
      }
      if (p.status === 'approved' && !opts.redo) {
        results.push({ id: it.id, ok: false, error: 'Approved already; not changed' });
        continue;
      }
      const cols = emailColumns(it.subjects, it.bodies);
      const subjects = p.subjects.map((v, i) => cols[`subject_${i + 1}`] ?? v);
      const bodies = p.bodies.map((v, i) => cols[`body_${i + 1}`] ?? v);
      const status = statusFor(subjects, bodies, p.status);
      const { error: e } = await admin.from('outbox_people').update({ ...cols, status, updated_at: now() }).eq('agency_id', agencyId).eq('id', it.id);
      if (e) {
        results.push({ id: it.id, ok: false, error: e.message });
        continue;
      }
      saved++;
      const missing = missingParts(subjects, bodies);
      results.push({ id: it.id, ok: true, status, ...(missing.length ? { missing } : {}) });
    }
    return { success: true, saved, results };
  } catch (err) {
    return fail(err);
  }
}

/** Approve (only people with all 5 emails written) or take approval back. */
export async function setOutboxApprovedAction(ids: string[], approved: boolean): Promise<{ success: true; updated: string[]; notReady: number } | Fail> {
  try {
    if (!Array.isArray(ids) || !ids.length || ids.length > 2000 || !ids.every(isUuid)) return { success: false, error: 'Tick people first.' };
    const { admin, agencyId } = await requireStaff();
    const updated: string[] = [];
    let notReady = 0;
    for (let i = 0; i < ids.length; i += 200) {
      const chunk = ids.slice(i, i + 200);
      const from = approved ? 'written' : 'approved';
      const { data, error } = await admin
        .from('outbox_people')
        .update({ status: approved ? 'approved' : 'written', updated_at: now() })
        .eq('agency_id', agencyId)
        .in('id', chunk)
        .eq('status', from)
        .select('id');
      if (error) return { success: false, error: error.message };
      const got = ((data || []) as { id: string }[]).map((r) => r.id);
      updated.push(...got);
      if (approved) {
        const { count } = await admin.from('outbox_people').select('id', { count: 'exact', head: true }).eq('agency_id', agencyId).in('id', chunk).eq('status', 'new');
        notReady += count || 0;
      }
    }
    return { success: true, updated, notReady };
  } catch (err) {
    return fail(err);
  }
}

/** Take people out of Outbox (their written emails go with them). They can be sent from Contacts again. */
export async function removeOutboxPeopleAction(ids: string[]): Promise<{ success: true } | Fail> {
  try {
    if (!Array.isArray(ids) || !ids.length || ids.length > 2000 || !ids.every(isUuid)) return { success: false, error: 'Tick people first.' };
    const { admin, agencyId } = await requireStaff();
    for (let i = 0; i < ids.length; i += 200) {
      const { error } = await admin.from('outbox_people').delete().eq('agency_id', agencyId).in('id', ids.slice(i, i + 200));
      if (error) return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err) {
    return fail(err);
  }
}

/** Delete an Outbox set and its emails. Only the person who made it, or a super admin. */
export async function deleteOutboxSetAction(setId: string): Promise<{ success: true } | Fail> {
  try {
    if (!isUuid(setId)) return { success: false, error: 'Unknown set.' };
    const { admin, agencyId, userId, role } = await requireStaff();
    const { data: set } = await admin.from('outbox_sets').select('id, created_by').eq('agency_id', agencyId).eq('id', setId).maybeSingle();
    if (!set) return { success: false, error: 'This Outbox set was not found.' };
    if (role !== 'super_admin' && set.created_by && set.created_by !== userId) return { success: false, error: 'Only the person who made this set can delete it.' };
    const { error } = await admin.from('outbox_sets').delete().eq('agency_id', agencyId).eq('id', setId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return fail(err);
  }
}
