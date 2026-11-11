'use server';

/**
 * Find People through Oppora (MCP `find_leads_for_companies`, Standard search, 1 credit per person),
 * then Find Emails (1 credit per email found), keeping only people with a valid work email.
 *
 * A run is driven step by step from the browser so each Server Action stays short:
 *   start -> poll task -> collect -> emails -> poll -> finish.
 */

import { createClient } from '@/lib/supabase/server';
import { getOrCreateProfile } from '@/lib/profiles';
import { extractGuestMetadata, extractLeadSetMetadata } from '@/lib/metadataSerializer';
import { Guest } from '@/types/crm';
import { updateGuestAction, bulkImportGuestsAction } from '@/actions/leads';
import { OpporaError, getCredits } from '@/lib/oppora/client';
import { callOpporaTool } from '@/lib/oppora/mcp';
import {
  companyDomain,
  isCompanySearched,
  OPPORA_STATUS,
  OPPORA_STATUS_KEY,
  OPPORA_SEARCHED_KEY,
} from '@/lib/oppora/shared';
import {
  toFindLeadsArgs,
  companyForLead,
  MANAGEMENT_LEVELS,
  DEPARTMENTS,
  MAX_LEAD_LIMIT,
  readTaskReply,
  type PeopleFilter,
} from '@/lib/oppora/people';

/* ── Types shared with the browser ─────────────────────────────────────────── */

export interface RunCompany {
  id: string;
  company: string;
  website: string;
  /** Oppora's id for this company, used to target Find People at it. */
  opporaId: number | null;
}

export interface PeopleRun {
  listId: number;
  listName: string;
  setId: string | null;
  companies: RunCompany[];
  filter: PeopleFilter;
  creditsBefore: number | null;
}

export interface RunLead {
  leadId: number;
  companyId: string;
  name: string;
  title: string;
  email: string;
  emailStatus: string;
  linkedin: string;
  managementLevel: string;
}

type Fail = { success: false; error: string; errorCode?: string };

/* ── Helpers ───────────────────────────────────────────────────────────────── */

const fail = (err: unknown): Fail => ({
  success: false,
  error: (err as Error)?.message || 'Something went wrong.',
  errorCode: err instanceof OpporaError ? err.code : undefined,
});

const isPersonRow = (g: { name?: string | null; company?: string | null }) => {
  const name = (g.name || '').trim().toLowerCase();
  return Boolean(name && name !== (g.company || '').trim().toLowerCase());
};

async function requireUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Unauthorized');
  const profile = await getOrCreateProfile(supabase, user);
  if (!profile?.agency_id) throw new Error('No agency found');
  return { supabase, user, profile };
}

/** Same rule as updateGuestAction: super admins, the set's owner, or users the set is shared with. */
async function canEditSet(ctx: Awaited<ReturnType<typeof requireUser>>, setId: string | null): Promise<boolean> {
  if (!setId) return true;
  const { supabase, user, profile } = ctx;
  const { data: setRow } = await supabase
    .from('lead_sets')
    .select('*')
    .eq('id', setId)
    .eq('agency_id', profile.agency_id)
    .maybeSingle();
  if (!setRow) return true;
  const meta = extractLeadSetMetadata(setRow);
  const isOwner =
    profile.role === 'super_admin' ||
    (setRow.created_by && setRow.created_by === user.id) ||
    (!setRow.created_by &&
      meta.cleanCreatorName &&
      profile.full_name &&
      meta.cleanCreatorName.toLowerCase() === profile.full_name.toLowerCase());
  return Boolean(isOwner || meta.allowed_user_ids.includes(user.id));
}

function cleanFilter(f: PeopleFilter): PeopleFilter {
  const list = (v: unknown, allowed?: readonly string[]) =>
    (Array.isArray(v) ? v : [])
      .map((x) => String(x).trim())
      .filter((x) => x && (!allowed || allowed.includes(x)))
      .slice(0, 50);
  return {
    managementLevels: list(f.managementLevels, MANAGEMENT_LEVELS),
    departments: list(f.departments, DEPARTMENTS),
    titles: list(f.titles),
    experience: typeof f.experience === 'string' ? f.experience : '',
    leadLimit: Math.min(MAX_LEAD_LIMIT, Math.max(1, Math.round(Number(f.leadLimit) || 1))),
  };
}

/**
 * When Oppora's reply carries no task id, find the task it just started for this list. Free.
 * `titleStart` is "Finding People" or "Finding emails", as Oppora names its tasks.
 */
async function latestListTask(listId: number, titleStart: string, since: number): Promise<number | null> {
  const res = await callOpporaTool<{ tasks?: Record<string, unknown>[] }>('list_my_tasks', { limit: 10 });
  const match = (res.tasks || []).find(
    (t) =>
      Number(t.resource_id) === listId &&
      String(t.title || '').startsWith(titleStart) &&
      Date.parse(String(t.created_at || '')) >= since - 60_000
  );
  return match ? Number(match.task_id) : null;
}

async function startFindLeads(run: PeopleRun, companyIds: number[]) {
  const since = Date.now();
  const reply = await callOpporaTool('find_leads_for_companies', toFindLeadsArgs(run.filter, { listId: run.listId, companyIds }));
  const task = readTaskReply(reply);
  if (!task.done && task.taskId === null) task.taskId = await latestListTask(run.listId, 'Finding People', since);
  return task;
}

/* ── Steps ─────────────────────────────────────────────────────────────────── */

export async function getOpporaBalanceAction(): Promise<{ success: true; remaining: number | null } | Fail> {
  try {
    await requireUser();
    return { success: true, remaining: await getCredits() };
  } catch (err) {
    return fail(err);
  }
}

/** Step 1: put the companies in an Oppora list (free) and start Find People with the main filter. */
export async function startFindPeopleAction(
  companyIds: string[],
  rawFilter: PeopleFilter,
  /** findAgain: also search companies that were searched before (the user chose Find again). */
  options: { findAgain?: boolean } = {}
): Promise<{ success: true; run: PeopleRun; taskId: number | null; done: boolean } | Fail> {
  try {
    const ctx = await requireUser();
    const filter = cleanFilter(rawFilter);
    if (filter.managementLevels.length === 0) return { success: false, error: 'Pick at least one management level.' };

    const { data: rows } = await ctx.supabase
      .from('guests')
      .select('*')
      .eq('agency_id', ctx.profile.agency_id)
      .in('id', companyIds.slice(0, 500));
    const companies = (rows || []).filter((r) => {
      const meta = extractGuestMetadata(r);
      return (
        !isPersonRow(r) &&
        meta.pipeline_type === 'lead' &&
        companyDomain(r.website) &&
        (options.findAgain || !isCompanySearched(meta.raw_data))
      );
    });
    if (companies.length === 0) return { success: false, error: 'None of these companies can be searched.' };

    const setIds = [...new Set(companies.map((c) => c.set_id || null))];
    for (const setId of setIds) {
      if (!(await canEditSet(ctx, setId))) {
        return { success: false, error: 'Permission denied: You do not have edit access to this Set.' };
      }
    }

    const setName = setIds.length === 1 ? companies[0].set_name || 'Unassigned' : 'Mixed sets';
    const listName = `AmpHQ · ${setName}`.slice(0, 200);
    const list = await callOpporaTool<{ result?: { id?: number }; id?: number }>('create_list', { name: listName });
    const listId = list.result?.id ?? list.id;
    if (!listId) throw new Error('Oppora did not return a list.');

    // Free: saves the companies in Oppora and adds them to the list. Ids come back in the same order.
    const runCompanies: RunCompany[] = [];
    for (let i = 0; i < companies.length; i += 100) {
      const chunk = companies.slice(i, i + 100);
      const saved = await callOpporaTool<{ company_ids?: number[] }>('create_companies_bulk', {
        list_id: listId,
        companies: chunk.map((c) => ({
          name: c.company || companyDomain(c.website),
          domain: companyDomain(c.website),
          website: c.website,
          ...(c.linkedin && /linkedin\.com\/company\//i.test(c.linkedin) ? { linkedin: c.linkedin } : {}),
        })),
      });
      const ids = saved.company_ids || [];
      chunk.forEach((c, idx) =>
        runCompanies.push({
          id: c.id,
          company: c.company,
          website: c.website,
          opporaId: ids.length === chunk.length ? ids[idx] : null,
        })
      );
    }

    const run: PeopleRun = {
      listId,
      listName,
      setId: setIds.length === 1 ? setIds[0] : null,
      companies: runCompanies,
      filter,
      creditsBefore: await getCredits().catch(() => null),
    };
    const opporaIds = runCompanies.map((c) => c.opporaId).filter((x): x is number => typeof x === 'number');
    if (opporaIds.length !== runCompanies.length) throw new Error('Oppora did not return all company ids.');

    const started = await startFindLeads(run, opporaIds);
    if (!started.done && started.taskId === null) throw new Error('Oppora started the search but gave no way to track it.');
    return { success: true, run, taskId: started.taskId, done: started.done };
  } catch (err) {
    return fail(err);
  }
}

/** Progress of an Oppora background task (Find People or Find Emails). Free. */
export async function pollOpporaTaskAction(
  taskId: number
): Promise<{ success: true; done: boolean; failed: boolean; progress: number; summary: string } | Fail> {
  try {
    await requireUser();
    const t = await callOpporaTool<{ status?: string; progress?: number; summary?: string }>('get_task_status', {
      task_id: taskId,
    });
    const status = String(t.status || '').toLowerCase();
    return {
      success: true,
      done: status === 'completed' || status === 'success',
      failed: status === 'failed' || status === 'failure' || status === 'error',
      progress: Number(t.progress) || 0,
      summary: String(t.summary || ''),
    };
  } catch (err) {
    return fail(err);
  }
}

/** The people Oppora has saved in the run's list for the run's companies. Free. */
export async function collectRunLeadsAction(run: PeopleRun): Promise<{ success: true; leads: RunLead[] } | Fail> {
  try {
    await requireUser();
    const leads: RunLead[] = [];
    for (let page = 1; page <= 50; page++) {
      const res = await callOpporaTool<{
        has_more?: boolean;
        results?: Record<string, unknown>[];
      }>('list_my_saved_leads', { list_id: run.listId, page, limit: 100 });
      for (const r of res.results || []) {
        const company = companyForLead(
          { company_domain: r.company_domain as string, company_name: r.company_name as string },
          run.companies
        );
        if (!company) continue;
        leads.push({
          leadId: Number(r.lead_id),
          companyId: company.id,
          name: `${r.first_name || ''} ${r.last_name || ''}`.trim(),
          title: String(r.title || ''),
          email: String(r.email || ''),
          emailStatus: String(r.email_status || ''),
          linkedin: String(r.linkedin_url || ''),
          managementLevel: String(r.management_level || ''),
        });
      }
      if (!res.has_more) break;
    }
    return { success: true, leads };
  } catch (err) {
    return fail(err);
  }
}

/** Step 2: find emails for people that don't already have a valid one (misses are free). */
export async function startFindEmailsAction(
  run: PeopleRun,
  leads: RunLead[]
): Promise<{ success: true; taskId: number | null; queued: number } | Fail> {
  try {
    await requireUser();
    const ids = leads.filter((l) => l.emailStatus.toLowerCase() !== 'valid').map((l) => l.leadId);
    if (ids.length === 0) return { success: true, taskId: null, queued: 0 };
    const since = Date.now();
    const reply = await callOpporaTool('find_emails_for_leads', { list_id: run.listId, lead_ids: ids });
    const task = readTaskReply(reply);
    if (!task.done && task.taskId === null) task.taskId = await latestListTask(run.listId, 'Finding emails', since);
    if (!task.done && task.taskId === null) throw new Error('Oppora started finding emails but gave no way to track it.');
    return { success: true, taskId: task.done ? null : task.taskId, queued: ids.length };
  } catch (err) {
    return fail(err);
  }
}

/**
 * Step 3: add people with a valid email to the People tab and record each company's result.
 * Writes skip page revalidation; the browser updates its own table.
 */
export async function finishFindPeopleAction(
  run: PeopleRun
): Promise<
  | {
      success: true;
      people: Guest[];
      updatedCompanies: Guest[];
      perCompany: Record<string, { status: string; names: string[] }>;
      creditsUsed: number | null;
      creditsRemaining: number | null;
    }
  | Fail
> {
  try {
    const ctx = await requireUser();
    const collected = await collectRunLeadsAction(run);
    if (!collected.success) return collected;

    const { data: rows } = await ctx.supabase
      .from('guests')
      .select('*')
      .eq('agency_id', ctx.profile.agency_id)
      .in('id', run.companies.map((c) => c.id));
    const rowById = new Map((rows || []).map((r) => [r.id as string, r]));

    // People already in AmpHQ for these companies are never added twice.
    const companyNames = [...new Set((rows || []).map((r) => r.company).filter(Boolean))];
    const { data: existing } = await ctx.supabase
      .from('guests')
      .select('name, company, linkedin, email, set_id')
      .eq('agency_id', ctx.profile.agency_id)
      .in('company', companyNames.length ? companyNames : ['']);
    const known = new Set(
      (existing || [])
        .filter(isPersonRow)
        .flatMap((g) => [g.linkedin, g.email].filter(Boolean).map((v) => String(v).toLowerCase()))
    );

    const perCompany: Record<string, { status: string; names: string[] }> = {};
    const people: Guest[] = [];
    const updatedCompanies: Guest[] = [];

    // Group new people by set so each insert lands in the right set.
    const toInsert = new Map<string, Partial<Guest>[]>();
    for (const c of run.companies) {
      const row = rowById.get(c.id);
      if (!row) continue;
      const meta = extractGuestMetadata(row);
      const all = collected.leads.filter((l) => l.companyId === c.id);
      // On a repeat search, people already in AmpHQ still count as found but are not added again,
      // and only enough new people are added to reach the per-company limit.
      const isKnown = (l: RunLead) => known.has(l.email.toLowerCase()) || Boolean(l.linkedin && known.has(l.linkedin.toLowerCase()));
      const allValid = all.filter((l) => l.emailStatus.toLowerCase() === 'valid' && l.email);
      const alreadyAdded = allValid.filter(isKnown);
      const valid = allValid
        .filter((l) => !isKnown(l))
        .slice(0, Math.max(0, run.filter.leadLimit - alreadyAdded.length));
      valid.forEach((l) => {
        known.add(l.email.toLowerCase());
        if (l.linkedin) known.add(l.linkedin.toLowerCase());
      });

      const foundCount = Math.min(run.filter.leadLimit, valid.length + alreadyAdded.length);
      const status =
        foundCount > 0
          ? OPPORA_STATUS.found(foundCount)
          : all.length > 0
            ? OPPORA_STATUS.noVerifiedContact
            : OPPORA_STATUS.nobodyFound;
      perCompany[c.id] = {
        status,
        names: [...valid.map((l) => l.name), ...alreadyAdded.map((l) => `${l.name} (already added)`)],
      };

      const key = String(row.set_id || '');
      toInsert.set(key, [
        ...(toInsert.get(key) || []),
        ...valid.map((l) => ({
          name: l.name,
          company: row.company,
          website: row.website,
          youtube: row.youtube,
          linkedin: l.linkedin,
          email: l.email,
          role: l.title,
          status: 'new',
          pipeline_type: 'lead',
          potential: meta.potential,
          set_id: row.set_id,
          set_name: row.set_name,
          set_number: row.set_number,
          raw_data: { Source: 'Oppora', Seniority: l.managementLevel, 'Email Status': 'Valid' },
        })),
      ]);

      const saved = await updateGuestAction(
        c.id,
        {
          raw_data: {
            ...(meta.raw_data || {}),
            [OPPORA_STATUS_KEY]: status,
            [OPPORA_SEARCHED_KEY]: new Date().toISOString(),
          },
        },
        { skipRevalidate: true }
      );
      if (saved.success && saved.data) updatedCompanies.push(saved.data);
    }

    for (const [, batch] of toInsert) {
      if (batch.length === 0) continue;
      const first = batch[0];
      const imported = await bulkImportGuestsAction(
        batch,
        {
          setId: (first.set_id as string) || undefined,
          setName: (first.set_name as string) || undefined,
          setNumber: (first.set_number as number) ?? undefined,
        },
        'lead',
        { skipRevalidate: true }
      );
      if (!imported.success) throw new Error(imported.error || 'Could not save the people found.');
      people.push(...(imported.data || []));
    }

    const creditsRemaining = await getCredits().catch(() => null);
    const creditsUsed =
      run.creditsBefore !== null && creditsRemaining !== null && Number.isFinite(run.creditsBefore)
        ? Math.max(0, run.creditsBefore - creditsRemaining)
        : null;
    return { success: true, people, updatedCompanies, perCompany, creditsUsed, creditsRemaining };
  } catch (err) {
    return fail(err);
  }
}

/* ── Saved filters ─────────────────────────────────────────────────────────── */

export interface SavedPeopleFilter {
  id: string;
  name: string;
  filters: PeopleFilter;
  creator_name: string | null;
  updated_at: string;
}

const MISSING_TABLE = '42P01';
const SETUP_MESSAGE = 'Saved filters need a one-time database setup (supabase/oppora_people_filters.sql).';

export async function listSavedPeopleFiltersAction(): Promise<
  { success: true; filters: SavedPeopleFilter[] } | (Fail & { setupNeeded?: boolean })
> {
  try {
    const { supabase, profile } = await requireUser();
    const { data, error } = await supabase
      .from('oppora_people_filters')
      .select('id, name, filters, creator_name, updated_at')
      .eq('agency_id', profile.agency_id)
      .order('updated_at', { ascending: false });
    if (error) {
      if (error.code === MISSING_TABLE || /does not exist|schema cache/i.test(error.message)) {
        return { success: false, error: SETUP_MESSAGE, setupNeeded: true };
      }
      return { success: false, error: error.message };
    }
    return { success: true, filters: (data || []) as SavedPeopleFilter[] };
  } catch (err) {
    return fail(err);
  }
}

/** Saves a filter by name; saving with an existing name replaces that filter. */
export async function savePeopleFilterAction(
  name: string,
  filter: PeopleFilter
): Promise<{ success: true; filter: SavedPeopleFilter } | Fail> {
  try {
    const { supabase, user, profile } = await requireUser();
    const cleanName = name.trim().slice(0, 80);
    if (!cleanName) return { success: false, error: 'Give the filter a name.' };
    const filters = cleanFilter(filter);

    const { data: existing } = await supabase
      .from('oppora_people_filters')
      .select('id')
      .eq('agency_id', profile.agency_id)
      .ilike('name', cleanName.replace(/[%_]/g, '\\$&'))
      .maybeSingle();

    const payload = {
      agency_id: profile.agency_id,
      name: cleanName,
      filters,
      created_by: user.id,
      creator_name: profile.full_name || null,
      updated_at: new Date().toISOString(),
    };
    const query = existing
      ? supabase.from('oppora_people_filters').update(payload).eq('id', existing.id)
      : supabase.from('oppora_people_filters').insert(payload);
    const { data, error } = await query.select('id, name, filters, creator_name, updated_at').single();
    if (error) {
      if (error.code === MISSING_TABLE || /does not exist|schema cache/i.test(error.message)) {
        return { success: false, error: SETUP_MESSAGE };
      }
      return { success: false, error: error.message };
    }
    return { success: true, filter: data as SavedPeopleFilter };
  } catch (err) {
    return fail(err);
  }
}

export async function deletePeopleFilterAction(id: string): Promise<{ success: true } | Fail> {
  try {
    const { supabase, profile } = await requireUser();
    const { error } = await supabase
      .from('oppora_people_filters')
      .delete()
      .eq('id', id)
      .eq('agency_id', profile.agency_id);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err) {
    return fail(err);
  }
}
