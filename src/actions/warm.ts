'use server';

/**
 * Warm Leads: named lists of YouTube Radar channels, reviewed Good / Bad / Skip with notes and a Prime POC.
 * Same rules as Feelz Bot's Warm page, so the Feelz Bot Review skill works on both. Every action checks the
 * caller first (lib/radar/server) and the screen updates itself: nothing here reloads the page.
 */

import { isUuid, type AdminClient } from '@/lib/portalAccess';
import { requireStaff, isMissingTable, fail, type Fail } from '@/lib/radar/server';
import { syncAddedChannels, warmPoolId } from '@/lib/warm/server';
import {
  cleanRating,
  matchPaste,
  missingFor,
  parsePaste,
  leadSetNotes,
  WARM_LEAD_COLUMNS,
  WARM_POOL_NAME,
  type PastePreviewRow,
  type WarmLead,
  type WarmList,
  type WarmRating,
} from '@/lib/warm/shared';
import { createLeadSetAction } from '@/actions/sets';
import { bulkImportGuestsAction } from '@/actions/leads';
import type { Guest } from '@/types/crm';

const SETUP_NOTE = 'Run supabase/warm_leads.sql in Supabase (SQL Editor) to switch on Warm Leads.';
const PAGE = 1000;
const MAX_LEADS = 5000;
const MAX_IDS = 200;
const NOTES_MAX = 12000;
const POC_MAX = 600;

async function listLeads(admin: AdminClient, agencyId: string, listId: string, columns = WARM_LEAD_COLUMNS) {
  const rows: WarmLead[] = [];
  for (let from = 0; from < MAX_LEADS; from += PAGE) {
    const { data, error } = await admin
      .from('warm_leads')
      .select(columns)
      .eq('agency_id', agencyId)
      .eq('list_id', listId)
      .order('position', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) return { data: null, error };
    rows.push(...((data || []) as WarmLead[]));
    if (!data || data.length < PAGE) break;
  }
  return { data: rows, error: null };
}

/* ── Lists ───────────────────────────────────────────────────────────────── */

/** Every Warm Leads list, newest first, with its counts. */
export async function getWarmListsAction(): Promise<{ success: true; ready: boolean; note?: string; lists: WarmList[] } | Fail> {
  try {
    const { admin, agencyId } = await requireStaff();
    const { data: lists, error } = await admin
      .from('warm_lists')
      .select('id, name, created_at')
      .eq('agency_id', agencyId)
      .order('created_at', { ascending: false })
      .limit(500);
    if (isMissingTable(error)) return { success: true, ready: false, note: SETUP_NOTE, lists: [] };
    if (error) return { success: false, error: error.message };

    // Counts from three short columns only
    const counts = new Map<string, WarmList>();
    for (const l of (lists || []) as { id: string; name: string; created_at: string }[]) {
      const pool = l.name === WARM_POOL_NAME;
      counts.set(l.id, { ...l, name: pool ? 'Warm' : l.name, pool, leads: 0, good: 0, bad: 0, skip: 0, a: 0, b: 0, c: 0 });
    }
    for (let from = 0; from < 20000; from += PAGE) {
      const { data, error: e2 } = await admin
        .from('warm_leads')
        .select('list_id, rating, tier')
        .eq('agency_id', agencyId)
        .range(from, from + PAGE - 1);
      if (e2) return { success: false, error: e2.message };
      for (const r of (data || []) as { list_id: string; rating: string; tier: string }[]) {
        const c = counts.get(r.list_id);
        if (!c) continue;
        c.leads++;
        if (r.rating === 'good') c.good++;
        else if (r.rating === 'bad') c.bad++;
        else if (r.rating === 'skip') c.skip++;
        if (r.tier === 'A') c.a++;
        else if (r.tier === 'B') c.b++;
        else if (r.tier === 'C') c.c++;
      }
      if (!data || data.length < PAGE) break;
    }
    return { success: true, ready: true, lists: [...counts.values()] };
  } catch (err) {
    return fail(err);
  }
}

/** One list and its leads. */
export async function getWarmListAction(listId: string): Promise<{ success: true; list: { id: string; name: string; created_at: string }; leads: WarmLead[] } | Fail> {
  try {
    if (!isUuid(listId)) return { success: false, error: 'Unknown list.' };
    const { admin, agencyId } = await requireStaff();
    const { data: list, error } = await admin.from('warm_lists').select('id, name, created_at').eq('agency_id', agencyId).eq('id', listId).maybeSingle();
    if (isMissingTable(error)) return { success: false, error: SETUP_NOTE };
    if (error) return { success: false, error: error.message };
    if (!list) return { success: false, error: 'This list was not found.' };
    const leads = await listLeads(admin, agencyId, listId);
    if (leads.error) return { success: false, error: leads.error.message };
    return { success: true, list: { ...list, name: list.name === WARM_POOL_NAME ? 'Warm' : list.name }, leads: leads.data || [] };
  } catch (err) {
    return fail(err);
  }
}

/** Warm: the channels added from YouTube Radar, with the same review columns as a Warm Leads list. */
export async function getWarmPoolAction(): Promise<{ success: true; list: { id: string; name: string; created_at: string }; leads: WarmLead[] } | Fail> {
  try {
    const { admin, agencyId, userId } = await requireStaff();
    let pool: string;
    try {
      pool = await warmPoolId(admin, agencyId, userId);
      await syncAddedChannels(admin, agencyId, userId);
    } catch (e) {
      if (isMissingTable(e as { code?: string })) return { success: false, error: SETUP_NOTE };
      throw e;
    }
    const leads = await listLeads(admin, agencyId, pool);
    if (leads.error) return { success: false, error: leads.error.message };
    return { success: true, list: { id: pool, name: 'Warm', created_at: '' }, leads: leads.data || [] };
  } catch (err) {
    return fail(err);
  }
}

export async function renameWarmListAction(listId: string, name: string): Promise<{ success: true } | Fail> {
  try {
    const clean = String(name || '').trim().slice(0, 120);
    if (!isUuid(listId) || !clean) return { success: false, error: 'Type a name.' };
    const { admin, agencyId } = await requireStaff();
    const { error } = await admin.from('warm_lists').update({ name: clean, updated_at: new Date().toISOString() }).eq('agency_id', agencyId).eq('id', listId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return fail(err);
  }
}

/** Deletes a named list. Its channels go back to Warm with their notes and ratings, so nothing is lost. */
export async function deleteWarmListAction(listId: string): Promise<{ success: true } | Fail> {
  try {
    if (!isUuid(listId)) return { success: false, error: 'Unknown list.' };
    const { admin, agencyId, userId } = await requireStaff();
    const pool = await warmPoolId(admin, agencyId, userId);
    if (pool === listId) return { success: false, error: 'Warm itself cannot be deleted.' };
    const { data: moved, error: mvErr } = await admin
      .from('warm_leads')
      .update({ list_id: pool, updated_at: new Date().toISOString() })
      .eq('agency_id', agencyId)
      .eq('list_id', listId)
      .select('radar_channel_id');
    if (mvErr) return { success: false, error: mvErr.message };
    const back = ((moved || []) as { radar_channel_id: string | null }[]).map((r) => r.radar_channel_id).filter(Boolean) as string[];
    for (let i = 0; i < back.length; i += 100) {
      await admin.from('radar_channels').update({ lane: 'added' }).eq('agency_id', agencyId).in('id', back.slice(i, i + 100));
    }
    const { error } = await admin.from('warm_lists').delete().eq('agency_id', agencyId).eq('id', listId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return fail(err);
  }
}

/* ── Warm -> a Warm Leads list ───────────────────────────────────────────── */

/**
 * Moves leads from Warm into a named list: a new one (name) or an existing one (listId). The rows keep their
 * notes, Prime POC and rating. Only rows still on Warm move, so two people can't move them twice.
 */
export async function moveWarmLeadsAction(
  leadIds: string[],
  target: { listId?: string; name?: string }
): Promise<{ success: true; moved: number; listId: string; listName: string } | Fail> {
  try {
    if (!Array.isArray(leadIds) || !leadIds.length || leadIds.length > MAX_IDS || !leadIds.every(isUuid)) {
      return { success: false, error: 'Nothing to move.' };
    }
    const { admin, agencyId, userId } = await requireStaff();
    const pool = await warmPoolId(admin, agencyId, userId);

    let listId = target.listId && isUuid(target.listId) ? target.listId : '';
    let listName = '';
    if (listId) {
      const { data } = await admin.from('warm_lists').select('id, name').eq('agency_id', agencyId).eq('id', listId).maybeSingle();
      if (!data || data.id === pool) return { success: false, error: 'That list was not found.' };
      listName = data.name;
    } else {
      listName = String(target.name || '').trim().slice(0, 120);
      if (!listName || listName === WARM_POOL_NAME) return { success: false, error: 'Type a name for the list.' };
      const { data, error } = await admin.from('warm_lists').insert({ agency_id: agencyId, name: listName, created_by: userId }).select('id').single();
      if (error) return { success: false, error: error.message };
      listId = data.id;
    }

    const { data: last } = await admin.from('warm_leads').select('position').eq('list_id', listId).order('position', { ascending: false }).limit(1);
    let pos = ((last || [])[0]?.position ?? 0) + 1;
    let moved = 0;
    const channels: string[] = [];
    // One update per lead keeps the order they were ticked in
    for (const id of leadIds) {
      const { data, error } = await admin
        .from('warm_leads')
        .update({ list_id: listId, position: pos, updated_at: new Date().toISOString() })
        .eq('agency_id', agencyId)
        .eq('list_id', pool)
        .eq('id', id)
        .select('radar_channel_id')
        .maybeSingle();
      if (error) return { success: false, error: error.message };
      if (!data) continue;
      moved++;
      pos++;
      if (data.radar_channel_id) channels.push(data.radar_channel_id);
    }
    for (let i = 0; i < channels.length; i += 100) {
      await admin.from('radar_channels').update({ lane: 'listed' }).eq('agency_id', agencyId).in('id', channels.slice(i, i + 100));
    }
    await admin.from('warm_lists').update({ updated_at: new Date().toISOString() }).eq('id', listId);
    return { success: true, moved, listId, listName };
  } catch (err) {
    return fail(err);
  }
}

/** Takes leads off Warm and puts their channels back in Needs review on YouTube Radar. */
export async function backToRadarAction(leadIds: string[]): Promise<{ success: true; moved: number } | Fail> {
  try {
    if (!Array.isArray(leadIds) || !leadIds.length || leadIds.length > MAX_IDS || !leadIds.every(isUuid)) {
      return { success: false, error: 'Nothing to move.' };
    }
    const { admin, agencyId, userId } = await requireStaff();
    const pool = await warmPoolId(admin, agencyId, userId);
    const { data, error } = await admin.from('warm_leads').delete().eq('agency_id', agencyId).eq('list_id', pool).in('id', leadIds).select('radar_channel_id');
    if (error) return { success: false, error: error.message };
    const channels = ((data || []) as { radar_channel_id: string | null }[]).map((r) => r.radar_channel_id).filter(Boolean) as string[];
    if (channels.length) await admin.from('radar_channels').update({ lane: 'review' }).eq('agency_id', agencyId).in('id', channels);
    return { success: true, moved: (data || []).length };
  } catch (err) {
    return fail(err);
  }
}

/* ── Review: rating, notes, Prime POC ────────────────────────────────────── */

export interface SaveItem {
  id: string;
  rating?: string | null;
  notes?: string;
  prime_poc?: string;
}
export interface SaveResult {
  id: string;
  ok: boolean;
  error?: string;
  rating?: string;
  missing?: string[];
}

/**
 * Saves a batch (Claude's review, the rating buttons, the notes box). Each item changes only the fields it
 * sends; an empty notes or Prime POC is never sent by the review, so nothing written by hand is wiped.
 */
export async function saveWarmLeadsAction(items: SaveItem[]): Promise<{ success: true; saved: number; results: SaveResult[] } | Fail> {
  try {
    if (!Array.isArray(items) || !items.length || items.length > 500) return { success: false, error: 'Nothing to save.' };
    const { admin, agencyId } = await requireStaff();
    const results: SaveResult[] = [];
    let saved = 0;
    for (const it of items) {
      if (!isUuid(it?.id)) {
        results.push({ id: String(it?.id), ok: false, error: 'Unknown lead id' });
        continue;
      }
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (it.rating !== undefined) {
        if (it.rating === null || it.rating === '') patch.rating = '';
        else {
          const r = cleanRating(it.rating);
          if (!r) {
            results.push({ id: it.id, ok: false, error: 'Rating must be good, bad or skip' });
            continue;
          }
          patch.rating = r;
        }
      }
      if (typeof it.notes === 'string') patch.notes = it.notes.slice(0, NOTES_MAX);
      if (typeof it.prime_poc === 'string') patch.prime_poc = it.prime_poc.slice(0, POC_MAX);
      const { data, error } = await admin
        .from('warm_leads')
        .update(patch)
        .eq('agency_id', agencyId)
        .eq('id', it.id)
        .select('id, rating, notes, prime_poc')
        .maybeSingle();
      if (error || !data) {
        results.push({ id: it.id, ok: false, error: error?.message || 'Lead not found' });
        continue;
      }
      saved++;
      results.push({ id: it.id, ok: true, rating: data.rating, missing: missingFor(data) });
    }
    return { success: true, saved, results };
  } catch (err) {
    return fail(err);
  }
}

/** Paste research: preview what would change, or save it (apply). Matched by website, then company name. */
export async function pasteWarmResearchAction(
  listId: string,
  text: string,
  replace: boolean,
  apply: boolean
): Promise<{ success: true; rows: PastePreviewRow[]; counts: Record<string, number>; saved: number } | Fail> {
  try {
    if (!isUuid(listId)) return { success: false, error: 'Unknown list.' };
    const rows = parsePaste(String(text || '').slice(0, 2_000_000));
    if (!rows.length) return { success: false, error: 'Nothing to read. Paste rows with a website (or company name), notes, Prime POC and rating.' };
    const { admin, agencyId } = await requireStaff();
    const leads = await listLeads(admin, agencyId, listId, 'id, name, company, website, notes, prime_poc, rating');
    if (leads.error) return { success: false, error: leads.error.message };
    const { preview, changes } = matchPaste(rows, leads.data || [], Boolean(replace));
    const counts = { update: 0, same: 0, no_match: 0 } as Record<string, number>;
    for (const p of preview) counts[p.result]++;
    let saved = 0;
    if (apply && changes.size) {
      const all = [...changes.entries()].map(([id, c]) => ({ id, ...c }));
      for (let i = 0; i < all.length; i += 400) {
        const res = await saveWarmLeadsAction(all.slice(i, i + 400));
        if (!res.success) return res;
        saved += res.saved;
      }
    }
    return { success: true, rows: preview, counts, saved };
  } catch (err) {
    return fail(err);
  }
}

/* ── Good leads -> Contacts ──────────────────────────────────────────────── */

/**
 * Move to Contacts: the list's Good leads become contact companies (a contact set with this name; moving
 * again into the same name adds to it). Their notes and Prime POC come along, so Contacts can find each
 * person's email. Each lead is moved once.
 */
export async function moveGoodToContactsAction(listId: string, setName: string): Promise<{ success: true; moved: number; setId: string } | Fail> {
  try {
    const name = String(setName || '').trim().slice(0, 120);
    if (!isUuid(listId) || !name) return { success: false, error: 'Type a name for the Lead Set.' };
    const { admin, agencyId } = await requireStaff();
    // Claim the Good leads first, so pressing twice (or two people) can't make two sets of the same leads
    const { data: claimed, error: claimErr } = await admin
      .from('warm_leads')
      .update({ stage: 'moving', updated_at: new Date().toISOString() })
      .eq('agency_id', agencyId)
      .eq('list_id', listId)
      .eq('rating', 'good')
      .is('moved_set_id', null)
      .neq('stage', 'moving')
      .select(WARM_LEAD_COLUMNS);
    if (claimErr) return { success: false, error: claimErr.message };
    const good = ((claimed || []) as WarmLead[]).sort((a, b) => a.position - b.position);
    if (!good.length) return { success: false, error: 'No Good leads to move: rate leads Good first.' };
    const release = () =>
      admin.from('warm_leads').update({ stage: 'new' }).eq('agency_id', agencyId).in('id', good.map((l) => l.id)).eq('stage', 'moving');

    // A contact set with this name already made from Warm is added to, not made twice
    let target: { id: string; set_name: string; set_number: number | null } | null = null;
    const { data: same } = await admin.from('lead_sets').select('id, set_name, set_number').eq('agency_id', agencyId).eq('set_name', name).limit(5);
    if (same?.length) {
      const { data: ours } = await admin
        .from('warm_leads')
        .select('moved_set_id')
        .eq('agency_id', agencyId)
        .in('moved_set_id', same.map((s: { id: string }) => s.id))
        .limit(1);
      const hit = ours?.[0]?.moved_set_id;
      if (hit) target = same.find((s: { id: string }) => s.id === hit) || null;
    }
    if (!target) {
      const made = await createLeadSetAction(name, undefined, undefined, 'lead');
      if (!made.success || !made.data) {
        await release();
        return { success: false, error: made.error || 'Could not make the contact set.' };
      }
      target = { id: made.data.id, set_name: made.data.set_name, set_number: made.data.set_number ?? null };
    }
    const made = { data: target };
    const toGuest = (l: WarmLead): Partial<Guest> => {
      const company = l.company || l.name;
      return {
        name: company,
        company,
        website: l.website,
        youtube: l.youtube,
        linkedin: l.linkedin,
        email: l.email,
        potential: 'good',
        notes: leadSetNotes(l),
        raw_data: Object.fromEntries(
          Object.entries({ Source: 'Warm Leads', Tier: l.tier, Format: l.format, Subscribers: l.subscribers == null ? '' : String(l.subscribers) }).filter(([, v]) => v)
        ),
      };
    };
    const imported = await bulkImportGuestsAction(good.map(toGuest), { setId: made.data.id, setName: made.data.set_name, setNumber: made.data.set_number ?? undefined }, 'lead', {
      skipRevalidate: true,
    });
    if (!imported.success) {
      await release();
      return { success: false, error: imported.error || 'Could not add the leads.' };
    }
    for (let i = 0; i < good.length; i += 100) {
      await admin
        .from('warm_leads')
        .update({ moved_set_id: made.data.id, stage: 'moved', updated_at: new Date().toISOString() })
        .eq('agency_id', agencyId)
        .in('id', good.slice(i, i + 100).map((l) => l.id));
    }
    return { success: true, moved: good.length, setId: made.data.id };
  } catch (err) {
    return fail(err);
  }
}

/** Ratings for many leads at once (Mark Good / Bad / Skip on the ticked rows). */
export async function rateWarmLeadsAction(ids: string[], rating: WarmRating | ''): Promise<{ success: true; updated: number } | Fail> {
  try {
    if (!Array.isArray(ids) || !ids.length || ids.length > MAX_IDS || !ids.every(isUuid)) return { success: false, error: 'Nothing to rate.' };
    if (rating !== '' && !cleanRating(rating)) return { success: false, error: 'Rating must be good, bad or skip' };
    const { admin, agencyId } = await requireStaff();
    const { data, error } = await admin
      .from('warm_leads')
      .update({ rating, updated_at: new Date().toISOString() })
      .eq('agency_id', agencyId)
      .in('id', ids)
      .select('id');
    if (error) return { success: false, error: error.message };
    return { success: true, updated: (data || []).length };
  } catch (err) {
    return fail(err);
  }
}
