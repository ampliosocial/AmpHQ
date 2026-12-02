'use server';

/**
 * Warm Leads: named lists of YouTube Radar channels, reviewed Good / Bad / Skip with notes and a Prime POC.
 * Same rules as Feelz Bot's Warm page, so the review skills (yt-sorting-review, review-bot-data) work on both. Every action checks the
 * caller first (lib/radar/server) and the screen updates itself: nothing here reloads the page.
 */

import { isUuid, type AdminClient } from '@/lib/portalAccess';
import { requireStaff, isMissingTable, fail, type Fail } from '@/lib/radar/server';
import { addChannelsToList, canOpenList, migrateOldWarm } from '@/lib/warm/server';
import {
  cleanRating,
  matchPaste,
  missingFor,
  parsePaste,
  leadSetNotes,
  WARM_LEAD_COLUMNS,
  WARM_POOL_NAME,
  type PastePreviewRow,
  type TeamMember,
  type WarmLead,
  type WarmList,
  type WarmRating,
} from '@/lib/warm/shared';
import { createLeadSetAction } from '@/actions/sets';
import { bulkImportGuestsAction } from '@/actions/leads';
import type { Guest } from '@/types/crm';

const SETUP_NOTE = 'Run supabase/warm_leads.sql in Supabase (SQL Editor) to switch on Warm.';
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

/* ── Sets ────────────────────────────────────────────────────────────────── */

type ListRow = { id: string; name: string; created_at: string; created_by: string | null; allowed_user_ids?: string[] | null };

/** Every Warm set the caller may open, newest first, with counts, who made it and who can open it. */
export async function getWarmListsAction(): Promise<{ success: true; ready: boolean; note?: string; accessReady: boolean; lists: WarmList[] } | Fail> {
  try {
    const { admin, agencyId, userId, role } = await requireStaff();
    try {
      await migrateOldWarm(admin, agencyId, userId);
    } catch (e) {
      if (isMissingTable(e as { code?: string })) return { success: true, ready: false, note: SETUP_NOTE, accessReady: false, lists: [] };
      throw e;
    }
    // '*' so a missing access column (warm_access.sql not run yet) is not an error
    const { data: lists, error } = await admin.from('warm_lists').select('*').eq('agency_id', agencyId).order('created_at', { ascending: false }).limit(500);
    if (isMissingTable(error)) return { success: true, ready: false, note: SETUP_NOTE, accessReady: false, lists: [] };
    if (error) return { success: false, error: error.message };
    const rows = (lists || []) as ListRow[];
    const accessReady = rows.length === 0 || rows.some((r) => 'allowed_user_ids' in r);
    const visible = rows.filter((r) => canOpenList(r, userId, role));

    const names = await teamNames(admin, agencyId);
    const counts = new Map<string, WarmList>();
    for (const l of visible) {
      const allowed = l.allowed_user_ids || [];
      counts.set(l.id, {
        id: l.id,
        name: l.name,
        created_at: l.created_at,
        created_by: l.created_by,
        created_by_name: (l.created_by && names.get(l.created_by)) || '',
        allowed_user_ids: allowed,
        access_names: allowed.map((id) => names.get(id) || 'Someone'),
        can_manage: role === 'super_admin' || l.created_by === userId,
        leads: 0, good: 0, bad: 0, skip: 0, a: 0, b: 0, c: 0,
      });
    }
    for (let from = 0; from < 20000; from += PAGE) {
      const { data, error: e2 } = await admin.from('warm_leads').select('list_id, rating, tier').eq('agency_id', agencyId).range(from, from + PAGE - 1);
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
    return { success: true, ready: true, accessReady, lists: [...counts.values()] };
  } catch (err) {
    return fail(err);
  }
}

/** Everyone on the team (not clients), for the access picker and creator names. */
async function teamNames(admin: AdminClient, agencyId: string) {
  const { data } = await admin.from('profiles').select('id, full_name, role').eq('agency_id', agencyId);
  const m = new Map<string, string>();
  for (const p of (data || []) as { id: string; full_name: string | null; role: string }[]) if (p.role !== 'client') m.set(p.id, p.full_name || 'Unnamed');
  return m;
}

export async function getTeamAction(): Promise<{ success: true; team: TeamMember[] } | Fail> {
  try {
    const { admin, agencyId } = await requireStaff();
    const names = await teamNames(admin, agencyId);
    return { success: true, team: [...names.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)) };
  } catch (err) {
    return fail(err);
  }
}

/** One set and its channels (if the caller may open it). */
export async function getWarmListAction(listId: string): Promise<{ success: true; list: { id: string; name: string; created_at: string }; leads: WarmLead[] } | Fail> {
  try {
    if (!isUuid(listId)) return { success: false, error: 'Unknown set.' };
    const { admin, agencyId, userId, role } = await requireStaff();
    const { data: list, error } = await admin.from('warm_lists').select('*').eq('agency_id', agencyId).eq('id', listId).maybeSingle();
    if (isMissingTable(error)) return { success: false, error: SETUP_NOTE };
    if (error) return { success: false, error: error.message };
    if (!list || list.name === WARM_POOL_NAME) return { success: false, error: 'This set was not found.' };
    if (!canOpenList(list as ListRow, userId, role)) return { success: false, error: "You don't have access to this set. Ask the person who made it." };
    const leads = await listLeads(admin, agencyId, listId);
    if (leads.error) return { success: false, error: leads.error.message };
    return { success: true, list: { id: list.id, name: list.name, created_at: list.created_at }, leads: leads.data || [] };
  } catch (err) {
    return fail(err);
  }
}

/** Who can open a set: an empty list means everyone. Only its maker or a super admin can change it. */
export async function setWarmAccessAction(listId: string, userIds: string[]): Promise<{ success: true } | Fail> {
  try {
    if (!isUuid(listId) || !Array.isArray(userIds) || !userIds.every(isUuid)) return { success: false, error: 'Unknown set.' };
    const { admin, agencyId, userId, role } = await requireStaff();
    const { data: list } = await admin.from('warm_lists').select('id, created_by').eq('agency_id', agencyId).eq('id', listId).maybeSingle();
    if (!list) return { success: false, error: 'This set was not found.' };
    if (role !== 'super_admin' && list.created_by !== userId) return { success: false, error: 'Only the person who made this set can change who can open it.' };
    const team = await teamNames(admin, agencyId);
    const ids = [...new Set(userIds.filter((id) => team.has(id)))];
    const { error } = await admin.from('warm_lists').update({ allowed_user_ids: ids.length ? ids : null, updated_at: new Date().toISOString() }).eq('id', listId);
    if (error) {
      if (/allowed_user_ids/.test(error.message || '')) return { success: false, error: 'Run supabase/warm_access.sql in Supabase (SQL Editor) to switch on access for Warm sets.' };
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err) {
    return fail(err);
  }
}

export async function renameWarmListAction(listId: string, name: string): Promise<{ success: true } | Fail> {
  try {
    const clean = String(name || '').trim().slice(0, 120);
    if (!isUuid(listId) || !clean || clean === WARM_POOL_NAME) return { success: false, error: 'Type a name.' };
    const { admin, agencyId, userId, role } = await requireStaff();
    const { data: list } = await admin.from('warm_lists').select('*').eq('agency_id', agencyId).eq('id', listId).maybeSingle();
    if (!list || !canOpenList(list as ListRow, userId, role)) return { success: false, error: 'This set was not found.' };
    const { error } = await admin.from('warm_lists').update({ name: clean, updated_at: new Date().toISOString() }).eq('id', listId);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return fail(err);
  }
}

/** Deletes a set (its maker or a super admin). Its channels go back to Needs review on YouTube Radar. */
export async function deleteWarmListAction(listId: string): Promise<{ success: true } | Fail> {
  try {
    if (!isUuid(listId)) return { success: false, error: 'Unknown set.' };
    const { admin, agencyId, userId, role } = await requireStaff();
    const { data: list } = await admin.from('warm_lists').select('id, created_by').eq('agency_id', agencyId).eq('id', listId).maybeSingle();
    if (!list) return { success: false, error: 'This set was not found.' };
    if (role !== 'super_admin' && list.created_by && list.created_by !== userId) return { success: false, error: 'Only the person who made this set can delete it.' };
    const ids = await listLeads(admin, agencyId, listId, 'radar_channel_id');
    const back = (ids.data || []).map((r) => (r as unknown as { radar_channel_id: string | null }).radar_channel_id).filter(Boolean) as string[];
    const { error } = await admin.from('warm_lists').delete().eq('agency_id', agencyId).eq('id', listId);
    if (error) return { success: false, error: error.message };
    for (let i = 0; i < back.length; i += 100) {
      await admin.from('radar_channels').update({ lane: 'review' }).eq('agency_id', agencyId).in('id', back.slice(i, i + 100));
    }
    return { success: true };
  } catch (err) {
    return fail(err);
  }
}

/* ── YouTube Radar -> a Warm set ─────────────────────────────────────────── */

/**
 * Add to Warm: Radar channels go into a new set (name, and who can open it) or an existing one. They leave
 * Needs review; only channels still there move, so two people pressing at once can't add them twice.
 */
export async function addToWarmAction(
  channelIds: string[],
  target: { listId?: string; name?: string; allowedUserIds?: string[] }
): Promise<{ success: true; added: number; listId: string; listName: string } | Fail> {
  try {
    if (!Array.isArray(channelIds) || !channelIds.length || channelIds.length > MAX_IDS || !channelIds.every(isUuid)) {
      return { success: false, error: 'Nothing to add.' };
    }
    const { admin, agencyId, userId, role } = await requireStaff();

    let listId = target.listId && isUuid(target.listId) ? target.listId : '';
    let listName = '';
    if (listId) {
      const { data } = await admin.from('warm_lists').select('*').eq('agency_id', agencyId).eq('id', listId).maybeSingle();
      if (!data || data.name === WARM_POOL_NAME || !canOpenList(data as ListRow, userId, role)) return { success: false, error: 'That set was not found.' };
      listName = data.name;
    } else {
      listName = String(target.name || '').trim().slice(0, 120);
      if (!listName || listName === WARM_POOL_NAME) return { success: false, error: 'Type a name for the set.' };
      const allowed = (target.allowedUserIds || []).filter(isUuid);
      const row: Record<string, unknown> = { agency_id: agencyId, name: listName, created_by: userId };
      if (allowed.length) row.allowed_user_ids = allowed;
      const { data, error } = await admin.from('warm_lists').insert(row).select('id').single();
      if (isMissingTable(error)) return { success: false, error: SETUP_NOTE };
      if (error) {
        if (/allowed_user_ids/.test(error.message || '')) return { success: false, error: 'Run supabase/warm_access.sql in Supabase to choose who can open a set, or leave access as everyone.' };
        return { success: false, error: error.message };
      }
      listId = data.id;
    }

    const { data: claimed, error: claimErr } = await admin
      .from('radar_channels')
      .update({ lane: 'added', updated_at: new Date().toISOString() })
      .eq('agency_id', agencyId)
      .in('id', channelIds)
      .in('lane', ['review', 'qualified'])
      .select('id');
    if (claimErr) return { success: false, error: claimErr.message };
    const ids = ((claimed || []) as { id: string }[]).map((r) => r.id);
    try {
      const added = await addChannelsToList(admin, agencyId, listId, ids);
      await admin.from('warm_lists').update({ updated_at: new Date().toISOString() }).eq('id', listId);
      return { success: true, added, listId, listName };
    } catch (e) {
      if (ids.length) await admin.from('radar_channels').update({ lane: 'review' }).eq('agency_id', agencyId).in('id', ids);
      throw e;
    }
  } catch (err) {
    return fail(err);
  }
}

/** Takes channels out of a set and puts them back in Needs review on YouTube Radar. */
export async function backToRadarAction(leadIds: string[]): Promise<{ success: true; moved: number } | Fail> {
  try {
    if (!Array.isArray(leadIds) || !leadIds.length || leadIds.length > MAX_IDS || !leadIds.every(isUuid)) {
      return { success: false, error: 'Nothing to move.' };
    }
    const { admin, agencyId } = await requireStaff();
    const { data, error } = await admin.from('warm_leads').delete().eq('agency_id', agencyId).in('id', leadIds).is('moved_set_id', null).select('radar_channel_id');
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
export async function moveGoodToContactsAction(
  listId: string,
  setName: string,
  /** Only these leads (the ticked ones); their Good ones move, the rest are skipped. All Good leads when left out. */
  onlyIds?: string[]
): Promise<{ success: true; moved: number; setId: string } | Fail> {
  try {
    const name = String(setName || '').trim().slice(0, 120);
    if (!isUuid(listId) || !name) return { success: false, error: 'Type a name for the Lead Set.' };
    if (onlyIds && (!Array.isArray(onlyIds) || !onlyIds.length || onlyIds.length > 500 || !onlyIds.every(isUuid))) {
      return { success: false, error: 'Tick up to 500 leads to move.' };
    }
    const { admin, agencyId } = await requireStaff();
    // Claim the Good leads first, so pressing twice (or two people) can't make two sets of the same leads
    let claim = admin
      .from('warm_leads')
      .update({ stage: 'moving', updated_at: new Date().toISOString() })
      .eq('agency_id', agencyId)
      .eq('list_id', listId)
      .eq('rating', 'good')
      .is('moved_set_id', null)
      .neq('stage', 'moving');
    if (onlyIds) claim = claim.in('id', onlyIds);
    const { data: claimed, error: claimErr } = await claim.select(WARM_LEAD_COLUMNS);
    if (claimErr) return { success: false, error: claimErr.message };
    const good = ((claimed || []) as WarmLead[]).sort((a, b) => a.position - b.position);
    if (!good.length) return { success: false, error: onlyIds ? 'None of the ticked leads is Good and still to move.' : 'No Good leads to move: rate leads Good first.' };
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
