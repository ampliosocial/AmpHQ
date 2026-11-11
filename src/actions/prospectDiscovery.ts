'use server';

/**
 * YouTube Prospect Engine: discovery runs and prospects.
 * A run is started with the "Run discovery" button and advanced step by step from the browser
 * (one YouTube search per step), so each Server Action stays short and progress is saved as it goes.
 */

import { createYoutubeClient, YtApiError } from '@/lib/prospectEngine/youtubeApi';
import { fetchChannelSnapshots, type SnapshotChannel } from '@/lib/prospectEngine/playlistSnapshot';
import { buildSeedThemes, planSearches, seedFormatWord, DEFAULT_INDUSTRY_QUERIES, type PlannedSearch } from '@/lib/prospectEngine/seedThemes';
import { scoreChannel, statusForCategory, DEFAULT_ICP_SETTINGS } from '@/lib/prospectEngine/icpScore';
import { buildCrmIndex, matchChannelToCrm, type CrmRecord } from '@/lib/prospectEngine/crmMatch';
import { extractGuestMetadata } from '@/lib/metadataSerializer';
import {
  requireStaff,
  usageToday,
  recordUsage,
  logEvent,
  markSearchLimitReached,
  fail,
  RESERVED_SEARCHES,
  type Ctx,
  type Fail,
  type YoutubeUsageToday,
} from '@/lib/prospectEngine/serverContext';

const MAX_SEARCHES_PER_RUN = 10;
const REPEAT_AFTER_DAYS = 14;
/** A run whose browser stopped calling for this long is treated as abandoned. */
const STALE_RUN_MINUTES = 10;
/** Only look at videos from the last few months, so found channels are active. */
const FRESH_DAYS = 120;
/** Size limit from the seeds: 5x the largest seed, never below 50,000 subscribers. */
const SIZE_MULTIPLE = 5;
const SIZE_FLOOR = 50_000;

export interface DiscoveryRun {
  id: string;
  status: 'running' | 'completed' | 'stopped' | 'failed';
  target: number;
  processed: number;
  qualified: number;
  needs_review: number;
  rejected: number;
  already_in_crm: number;
  searches: number;
  units: number;
  queries: PlannedSearch[];
  next_query: number;
  message: string | null;
  started_at: string;
  finished_at: string | null;
}

export interface ProspectRow {
  id: string;
  status: 'qualified' | 'needs_review' | 'rejected' | 'already_in_crm' | 'converted' | 'error';
  category: 'high' | 'potential' | 'review' | 'rejected';
  score: number;
  breakdown: { key: string; label: string; score: number; max: number; evidence: string[] }[];
  missing: string[];
  rejection_reasons: string[];
  company_name: string | null;
  company_website: string | null;
  company_status: string | null;
  founder_name: string | null;
  founder_title: string | null;
  founder_status: string | null;
  founder_evidence: string | null;
  industry: string | null;
  country: string | null;
  country_status: string | null;
  production_opportunity: string | null;
  crm_match: { guestId: string; company: string; matchedBy: string; where: string } | null;
  discovered_via: string | null;
  first_discovered_at: string;
  channel: {
    channel_id: string;
    title: string | null;
    custom_url: string | null;
    thumbnail_url: string | null;
    subscriber_count: number | null;
    subscribers_hidden: boolean;
    video_count: number | null;
    view_count: number | null;
    last_upload_at: string | null;
    description: string | null;
    recent_videos: { id: string; title: string; published_at: string | null }[];
  };
}

/* ── Helpers ───────────────────────────────────────────────────────────────── */

const pipelineLabel = (meta: { pipeline_type?: string; client_status?: string }) =>
  meta.pipeline_type === 'client_lead' ? 'Client' : meta.pipeline_type === 'yt_sorting' ? 'YT Sorting' : 'Lead Pipeline';

/** Every CRM company/person record, reduced for matching. */
async function loadCrmIndex(ctx: Ctx) {
  const records: CrmRecord[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await ctx.supabase
      .from('guests')
      .select('id, company, website, youtube, notes')
      .eq('agency_id', ctx.profile.agency_id)
      .range(from, from + 999);
    if (error) throw error;
    for (const g of data || []) {
      const meta = extractGuestMetadata(g);
      records.push({
        id: g.id,
        company: g.company || '',
        website: g.website || '',
        youtube: g.youtube || meta.raw_data?.['YT Link'] || '',
        channelId: meta.yt_classification?.channelId || null,
        where: pipelineLabel(meta),
      });
    }
    if (!data || data.length < 1000) break;
  }
  return buildCrmIndex(records);
}

/** Themes from the active seed channels (titles, descriptions, tags and their playlist videos). */
async function loadSeedThemes(ctx: Ctx) {
  const { data: links } = await ctx.supabase
    .from('yt_playlist_channels')
    .select('videos, yt_seed_playlists!inner(is_active), yt_channels!inner(title, description, keywords, recent_videos, subscriber_count)')
    .eq('agency_id', ctx.profile.agency_id)
    .eq('yt_seed_playlists.is_active', true);
  type Link = {
    videos: { title: string }[];
    yt_channels: {
      title: string | null;
      description: string | null;
      keywords: string | null;
      recent_videos: { title: string }[];
      subscriber_count: number | null;
    };
  };
  const seeds = ((links || []) as unknown as Link[]).map((l) => ({
    title: l.yt_channels.title,
    description: l.yt_channels.description,
    keywords: l.yt_channels.keywords,
    videoTitles: [...(l.videos || []), ...(l.yt_channels.recent_videos || [])].map((v) => v.title),
  }));
  // Channels far bigger than every seed are media brands or celebrities, not clients like the seeds.
  const seedMax = Math.max(0, ...((links || []) as unknown as Link[]).map((l) => Number(l.yt_channels.subscriber_count) || 0));
  const maxSubscribers = seedMax > 0 ? Math.max(SIZE_FLOOR, seedMax * SIZE_MULTIPLE) : null;
  return Object.assign(buildSeedThemes(seeds), { formatWord: seedFormatWord(seeds), maxSubscribers });
}

async function loadRun(ctx: Ctx, runId: string): Promise<DiscoveryRun | null> {
  const { data } = await ctx.supabase.from('yt_runs').select('*').eq('agency_id', ctx.profile.agency_id).eq('id', runId).maybeSingle();
  return (data as DiscoveryRun) || null;
}

async function finishRun(ctx: Ctx, run: DiscoveryRun, status: DiscoveryRun['status'], message: string) {
  await ctx.supabase
    .from('yt_runs')
    .update({ status, message, finished_at: new Date().toISOString(), heartbeat_at: new Date().toISOString() })
    .eq('id', run.id);
  await logEvent(ctx, status === 'completed' ? 'run_completed' : status === 'failed' ? 'run_failed' : 'run_stopped', message, {
    runId: run.id,
    processed: run.processed,
    qualified: run.qualified,
  });
}

/** Searches left today for the engine, keeping some for Classify. */
const searchesLeft = (u: YoutubeUsageToday) => Math.max(0, u.searchLimit - RESERVED_SEARCHES - u.searchCalls);

/* ── Overview ──────────────────────────────────────────────────────────────── */

export async function getDiscoveryOverviewAction(): Promise<
  | {
      success: true;
      stats: {
        channelsDiscovered: number;
        processed: number;
        qualified: number;
        high: number;
        needsReview: number;
        rejected: number;
        alreadyInCrm: number;
        today: number;
      };
      seedChannels: number;
      themes: string[];
      nextSearches: PlannedSearch[];
      usage: YoutubeUsageToday;
      searchesLeft: number;
      activeRun: DiscoveryRun | null;
      lastRun: DiscoveryRun | null;
      events: { id: string; type: string; message: string; created_at: string }[];
    }
  | Fail
> {
  try {
    const ctx = await requireStaff();
    const agency = ctx.profile.agency_id;
    const count = async (build: (q: ReturnType<typeof base>) => ReturnType<typeof base>) => {
      const { count: n, error } = await build(base());
      if (error) throw error;
      return n ?? 0;
    };
    const base = () => ctx.supabase.from('yt_prospects').select('id', { count: 'exact', head: true }).eq('agency_id', agency);
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [processed, qualified, high, needsReview, rejected, alreadyInCrm, today] = await Promise.all([
      count((q) => q),
      count((q) => q.eq('status', 'qualified')),
      count((q) => q.eq('category', 'high').neq('status', 'already_in_crm')),
      count((q) => q.eq('status', 'needs_review')),
      count((q) => q.eq('status', 'rejected')),
      count((q) => q.eq('status', 'already_in_crm')),
      count((q) => q.gte('first_discovered_at', startOfDay.toISOString())),
    ]);
    const { count: discovered } = await ctx.supabase
      .from('yt_channels')
      .select('id', { count: 'exact', head: true })
      .eq('agency_id', agency)
      .eq('source', 'discovered');
    const { count: seedChannels } = await ctx.supabase
      .from('yt_channels')
      .select('id', { count: 'exact', head: true })
      .eq('agency_id', agency)
      .eq('source', 'seed');

    const [themes, usage, recent, runs, events] = await Promise.all([
      loadSeedThemes(ctx),
      usageToday(ctx),
      ctx.supabase
        .from('yt_search_history')
        .select('query')
        .eq('agency_id', agency)
        .gte('searched_at', new Date(Date.now() - REPEAT_AFTER_DAYS * 86_400_000).toISOString()),
      ctx.supabase.from('yt_runs').select('*').eq('agency_id', agency).order('started_at', { ascending: false }).limit(2),
      ctx.supabase.from('yt_events').select('id, type, message, created_at').eq('agency_id', agency).order('created_at', { ascending: false }).limit(15),
    ]);
    const nextSearches = planSearches(themes, {
      industryQueries: DEFAULT_INDUSTRY_QUERIES,
      recentQueries: (recent.data || []).map((r) => r.query as string),
      limit: MAX_SEARCHES_PER_RUN,
      formatWord: themes.formatWord,
    });
    const allRuns = (runs.data || []) as DiscoveryRun[];
    const activeRun = allRuns.find((r) => r.status === 'running') || null;

    return {
      success: true,
      stats: { channelsDiscovered: discovered ?? 0, processed, qualified, high, needsReview, rejected, alreadyInCrm, today },
      seedChannels: seedChannels ?? 0,
      themes: themes.slice(0, 12).map((t) => t.term),
      nextSearches,
      usage,
      searchesLeft: searchesLeft(usage),
      activeRun,
      lastRun: allRuns.find((r) => r.status !== 'running') || null,
      events: (events.data || []) as { id: string; type: string; message: string; created_at: string }[],
    };
  } catch (err) {
    return fail(err);
  }
}

/* ── Runs ──────────────────────────────────────────────────────────────────── */

/** Start a run that checks up to `target` new channels. Only one run at a time. */
export async function startDiscoveryRunAction(target: number): Promise<{ success: true; run: DiscoveryRun } | Fail> {
  try {
    const ctx = await requireStaff();
    const agency = ctx.profile.agency_id;
    const goal = Math.min(100, Math.max(1, Math.round(target) || 20));

    // A run still marked running but silent for a while was abandoned (tab closed); retire it.
    const { data: running } = await ctx.supabase.from('yt_runs').select('*').eq('agency_id', agency).eq('status', 'running').maybeSingle();
    if (running) {
      const silentFor = (Date.now() - new Date(running.heartbeat_at).getTime()) / 60_000;
      if (silentFor < STALE_RUN_MINUTES) return { success: false, error: 'A discovery run is already in progress.' };
      await finishRun(ctx, running as DiscoveryRun, 'stopped', 'Stopped: the browser tab running it was closed.');
    }

    const usage = await usageToday(ctx);
    const left = searchesLeft(usage);
    if (left <= 0) {
      return { success: false, error: "Today's YouTube searches are used up. They reset at midnight Pacific time (about 1:30 PM IST)." };
    }
    const themes = await loadSeedThemes(ctx);
    const { data: recent } = await ctx.supabase
      .from('yt_search_history')
      .select('query')
      .eq('agency_id', agency)
      .gte('searched_at', new Date(Date.now() - REPEAT_AFTER_DAYS * 86_400_000).toISOString());
    const queries = planSearches(themes, {
      industryQueries: DEFAULT_INDUSTRY_QUERIES,
      recentQueries: (recent || []).map((r) => r.query as string),
      limit: Math.min(MAX_SEARCHES_PER_RUN, left),
      formatWord: themes.formatWord,
    });
    if (queries.length === 0) {
      return { success: false, error: 'Every search has been used in the last 14 days. Add more seeds or try again later.' };
    }

    const { data: run, error } = await ctx.supabase
      .from('yt_runs')
      .insert({ agency_id: agency, target: goal, queries, created_by: ctx.user.id })
      .select('*')
      .single();
    if (error) {
      if (error.code === '23505') return { success: false, error: 'A discovery run is already in progress.' };
      throw error;
    }
    await logEvent(ctx, 'run_started', `Discovery started: up to ${goal} new channels, ${queries.length} searches planned.`, { runId: run.id });
    return { success: true, run: run as DiscoveryRun };
  } catch (err) {
    return fail(err);
  }
}

/**
 * One step of a run: the next search, then score every new channel it found.
 * Safe to repeat: channels already saved are skipped, so a retried step never creates duplicates.
 */
export async function discoveryStepAction(runId: string): Promise<{ success: true; run: DiscoveryRun; done: boolean } | Fail> {
  try {
    const ctx = await requireStaff();
    const agency = ctx.profile.agency_id;
    let run = await loadRun(ctx, runId);
    if (!run) return { success: false, error: 'Run not found.' };
    if (run.status !== 'running') return { success: true, run, done: true };

    if (run.processed >= run.target || run.next_query >= run.queries.length) {
      const message = `Checked ${run.processed} new channels: ${run.qualified} qualified, ${run.needs_review} to review, ${run.rejected} rejected, ${run.already_in_crm} already in CRM.`;
      await finishRun(ctx, run, 'completed', message);
      return { success: true, run: { ...run, status: 'completed', message }, done: true };
    }

    const usage = await usageToday(ctx);
    if (searchesLeft(usage) <= 0) {
      const message = `Stopped: today's YouTube searches are used up. Checked ${run.processed} channels so far.`;
      await finishRun(ctx, run, 'stopped', message);
      return { success: true, run: { ...run, status: 'stopped', message }, done: true };
    }

    const planned = run.queries[run.next_query];
    const yt = createYoutubeClient({ budgetUnits: Math.max(0, usage.limit - usage.reserved - usage.used) });
    const region = run.next_query % 2 === 0 ? 'US' : 'GB';
    let found: string[] = [];
    let searchError: string | null = null;

    try {
      const res = await yt.get<{ items?: { snippet?: { channelId?: string } }[] }>('search', {
        part: 'snippet',
        type: 'video',
        q: planned.query,
        maxResults: 50,
        regionCode: region,
        relevanceLanguage: 'en',
        // Newest first surfaces smaller, active channels like the seeds; relevance favours the biggest names.
        order: 'date',
        publishedAfter: new Date(Date.now() - FRESH_DAYS * 86_400_000).toISOString(),
      });
      found = [...new Set((res.items || []).map((i) => i.snippet?.channelId).filter((x): x is string => Boolean(x)))];
    } catch (err) {
      await recordUsage(ctx, yt.usage);
      if (err instanceof YtApiError && (err.reason === 'quotaExceeded' || err.reason === 'budget')) {
        const message = `Stopped: ${err.message} Checked ${run.processed} channels so far.`;
        if (err.daily === 'search') await markSearchLimitReached(ctx, err.message);
        else await logEvent(ctx, 'quota_reached', err.message, { runId });
        await finishRun(ctx, run, 'stopped', message);
        return { success: true, run: { ...run, status: 'stopped', message }, done: true };
      }
      searchError = (err as Error).message;
    }

    // Skip channels already known (seeds, earlier discoveries), keep only as many as the run still needs.
    let newIds: string[] = [];
    if (found.length) {
      const { data: known } = await ctx.supabase.from('yt_channels').select('channel_id').eq('agency_id', agency).in('channel_id', found);
      const knownIds = new Set((known || []).map((k) => k.channel_id as string));
      newIds = found.filter((id) => !knownIds.has(id)).slice(0, run.target - run.processed);
    }

    let channels: SnapshotChannel[] = [];
    if (newIds.length) {
      try {
        channels = await fetchChannelSnapshots(yt, newIds);
      } catch (err) {
        if (!(err instanceof YtApiError && (err.reason === 'quotaExceeded' || err.reason === 'budget'))) throw err;
        searchError = err.message;
      }
    }
    await recordUsage(ctx, yt.usage);

    const counts = { qualified: 0, needs_review: 0, rejected: 0, already_in_crm: 0 };
    if (channels.length) {
      const [crm, themes] = await Promise.all([loadCrmIndex(ctx), loadSeedThemes(ctx)]);
      const themeTerms = themes.slice(0, 20).map((t) => t.term);
      const now = new Date().toISOString();

      const { data: savedChannels, error: chErr } = await ctx.supabase
        .from('yt_channels')
        .upsert(
          channels.map((c) => ({
            agency_id: agency,
            channel_id: c.channelId,
            source: 'discovered',
            title: c.title,
            description: c.description,
            custom_url: c.customUrl,
            thumbnail_url: c.thumbnailUrl,
            published_at: c.publishedAt,
            subscriber_count: c.subscriberCount,
            subscribers_hidden: c.subscribersHidden,
            video_count: c.videoCount,
            view_count: c.viewCount,
            declared_country: c.declaredCountry,
            keywords: c.keywords,
            uploads_playlist_id: c.uploadsPlaylistId,
            last_upload_at: c.lastUploadAt,
            recent_videos: c.recentVideos,
            links: c.links,
            website: c.website,
            api_fetched_at: now,
            updated_at: now,
          })),
          { onConflict: 'agency_id,channel_id', ignoreDuplicates: true }
        )
        .select('id, channel_id');
      if (chErr) throw chErr;
      const rowId = new Map((savedChannels || []).map((r) => [r.channel_id as string, r.id as string]));

      const prospects = channels
        .filter((c) => rowId.has(c.channelId))
        .map((c) => {
          const r = scoreChannel(
            {
              title: c.title,
              description: c.description,
              keywords: c.keywords,
              subscriberCount: c.subscriberCount,
              videoCount: c.videoCount,
              viewCount: c.viewCount,
              publishedAt: c.publishedAt,
              declaredCountry: c.declaredCountry,
              website: c.website,
              recentVideos: c.recentVideos,
              seedThemes: themeTerms,
              maxSubscribers: themes.maxSubscribers,
            },
            DEFAULT_ICP_SETTINGS
          );
          const match = matchChannelToCrm({ channelId: c.channelId, customUrl: c.customUrl, website: c.website, title: c.title }, crm);
          const status = match ? 'already_in_crm' : statusForCategory(r.category);
          counts[status] += 1;
          return {
            agency_id: agency,
            channel_row_id: rowId.get(c.channelId),
            status,
            category: r.category,
            score: r.score,
            breakdown: r.breakdown,
            missing: r.missing,
            rejection_reasons: r.rejectionReasons,
            company_name: r.company.name,
            company_website: r.company.website,
            company_status: r.company.status,
            founder_name: r.founder.name,
            founder_title: r.founder.title,
            founder_status: r.founder.status,
            founder_evidence: r.founder.evidence,
            industry: r.industry,
            country: r.country.value,
            country_status: r.country.status,
            production_opportunity: r.productionOpportunity,
            crm_match: match,
            discovered_via: planned.query,
            run_id: run!.id,
          };
        });
      if (prospects.length) {
        const { error: pErr } = await ctx.supabase.from('yt_prospects').upsert(prospects, { onConflict: 'agency_id,channel_row_id', ignoreDuplicates: true });
        if (pErr) throw pErr;
      }
    }

    await ctx.supabase.from('yt_search_history').insert({
      agency_id: agency,
      run_id: run.id,
      query: planned.query,
      search_type: planned.type,
      region,
      results: found.length,
      new_channels: channels.length,
      already_seen: found.length - newIds.length,
      error: searchError,
    });

    const processed = run.processed + channels.length;
    const update = {
      processed,
      qualified: run.qualified + counts.qualified,
      needs_review: run.needs_review + counts.needs_review,
      rejected: run.rejected + counts.rejected,
      already_in_crm: run.already_in_crm + counts.already_in_crm,
      searches: run.searches + (yt.usage.searchCalls > 0 ? 1 : 0),
      units: run.units + yt.usage.units,
      next_query: run.next_query + 1,
      heartbeat_at: new Date().toISOString(),
      message: `Searched "${planned.query}": ${found.length} channels found, ${channels.length} new.${searchError ? ` ${searchError}` : ''}`,
    };
    await ctx.supabase.from('yt_runs').update(update).eq('id', run.id);
    run = { ...run, ...update };
    return { success: true, run, done: false };
  } catch (err) {
    return fail(err);
  }
}

export async function stopDiscoveryRunAction(runId: string): Promise<{ success: true } | Fail> {
  try {
    const ctx = await requireStaff();
    const run = await loadRun(ctx, runId);
    if (run && run.status === 'running') {
      await finishRun(ctx, run, 'stopped', `Stopped by you after checking ${run.processed} channels.`);
    }
    return { success: true };
  } catch (err) {
    return fail(err);
  }
}

/* ── Prospects ─────────────────────────────────────────────────────────────── */

/**
 * Re-score every prospect with the current rules and seeds, from saved channel data (no YouTube calls).
 * Also re-checks the CRM, so companies added to the CRM since are marked "Already in CRM".
 * Prospects already moved to the Lead Pipeline are left as they are.
 */
export async function rescoreProspectsAction(): Promise<{ success: true; rescored: number; changed: number } | Fail> {
  try {
    const ctx = await requireStaff();
    const agency = ctx.profile.agency_id;
    const [crm, themes] = await Promise.all([loadCrmIndex(ctx), loadSeedThemes(ctx)]);
    const themeTerms = themes.slice(0, 20).map((t) => t.term);
    const { data, error } = await ctx.supabase
      .from('yt_prospects')
      .select(
        'id, status, category, score, channel:yt_channels!inner(channel_id, title, description, keywords, custom_url, subscriber_count, video_count, view_count, published_at, declared_country, website, recent_videos)'
      )
      .eq('agency_id', agency)
      .neq('status', 'converted');
    if (error) throw error;
    type Row = {
      id: string;
      status: string;
      category: string;
      score: number;
      channel: {
        channel_id: string;
        title: string | null;
        description: string | null;
        keywords: string | null;
        custom_url: string | null;
        subscriber_count: number | null;
        video_count: number | null;
        view_count: number | null;
        published_at: string | null;
        declared_country: string | null;
        website: string | null;
        recent_videos: { title: string; published_at: string | null }[];
      };
    };
    let changed = 0;
    const now = new Date().toISOString();
    for (const p of (data || []) as unknown as Row[]) {
      const c = p.channel;
      const r = scoreChannel(
        {
          title: c.title,
          description: c.description,
          keywords: c.keywords,
          subscriberCount: c.subscriber_count === null ? null : Number(c.subscriber_count),
          videoCount: c.video_count,
          viewCount: c.view_count === null ? null : Number(c.view_count),
          publishedAt: c.published_at,
          declaredCountry: c.declared_country,
          website: c.website,
          recentVideos: c.recent_videos || [],
          seedThemes: themeTerms,
          maxSubscribers: themes.maxSubscribers,
        },
        DEFAULT_ICP_SETTINGS
      );
      const match = matchChannelToCrm({ channelId: c.channel_id, customUrl: c.custom_url, website: c.website, title: c.title }, crm);
      const status = match ? 'already_in_crm' : statusForCategory(r.category);
      if (status !== p.status || r.category !== p.category || r.score !== p.score) changed++;
      await ctx.supabase
        .from('yt_prospects')
        .update({
          status,
          category: r.category,
          score: r.score,
          breakdown: r.breakdown,
          missing: r.missing,
          rejection_reasons: r.rejectionReasons,
          company_name: r.company.name,
          company_website: r.company.website,
          company_status: r.company.status,
          founder_name: r.founder.name,
          founder_title: r.founder.title,
          founder_status: r.founder.status,
          founder_evidence: r.founder.evidence,
          industry: r.industry,
          country: r.country.value,
          country_status: r.country.status,
          production_opportunity: r.productionOpportunity,
          crm_match: match,
          last_qualified_at: now,
          updated_at: now,
        })
        .eq('id', p.id);
    }
    const rescored = (data || []).length;
    await logEvent(ctx, 'rescored', `Re-scored ${rescored} prospects with the current rules (${changed} changed).`);
    return { success: true, rescored, changed };
  } catch (err) {
    return fail(err);
  }
}

export type ProspectFilter = 'all' | 'high' | 'potential' | 'needs_review' | 'rejected' | 'already_in_crm' | 'recent';

export async function listProspectsAction(opts: {
  filter?: ProspectFilter;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ success: true; prospects: ProspectRow[]; total: number } | Fail> {
  try {
    const ctx = await requireStaff();
    const pageSize = Math.min(100, Math.max(5, opts.pageSize || 25));
    const page = Math.max(1, opts.page || 1);

    let query = ctx.supabase
      .from('yt_prospects')
      .select(
        '*, channel:yt_channels!inner(channel_id, title, custom_url, thumbnail_url, subscriber_count, subscribers_hidden, video_count, view_count, last_upload_at, description, recent_videos)',
        { count: 'exact' }
      )
      .eq('agency_id', ctx.profile.agency_id);

    switch (opts.filter) {
      case 'high':
        query = query.eq('category', 'high').neq('status', 'already_in_crm');
        break;
      case 'potential':
        query = query.eq('category', 'potential').neq('status', 'already_in_crm');
        break;
      case 'needs_review':
      case 'rejected':
      case 'already_in_crm':
        query = query.eq('status', opts.filter);
        break;
      case 'recent':
        query = query.gte('first_discovered_at', new Date(Date.now() - 7 * 86_400_000).toISOString());
        break;
      default:
        break;
    }
    const search = (opts.search || '').trim().replace(/[%_,()]/g, ' ');
    if (search) query = query.or(`company_name.ilike.%${search}%,industry.ilike.%${search}%,founder_name.ilike.%${search}%`);

    const { data, count, error } = await query
      .order('score', { ascending: false })
      .order('first_discovered_at', { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);
    if (error) throw error;
    return { success: true, prospects: (data || []) as unknown as ProspectRow[], total: count ?? 0 };
  } catch (err) {
    return fail(err);
  }
}
