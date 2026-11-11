-- YouTube Prospect Engine, phase 2: video seeds, discovery runs, search history and prospects.
-- Run after yt_prospect_engine_phase1.sql. Safe to run more than once.

-- 1. A seed can be a playlist or a single video (its channel becomes a seed).
ALTER TABLE public.yt_seed_playlists ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'playlist';
DO $$ BEGIN
  ALTER TABLE public.yt_seed_playlists ADD CONSTRAINT yt_seed_playlists_kind_check CHECK (kind IN ('playlist', 'video'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Discovery runs (started with the "Run discovery" button). One running run per agency at a time.
CREATE TABLE IF NOT EXISTS public.yt_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'stopped', 'failed')),
    target INTEGER NOT NULL,                 -- new channels to check this run
    processed INTEGER NOT NULL DEFAULT 0,
    qualified INTEGER NOT NULL DEFAULT 0,
    needs_review INTEGER NOT NULL DEFAULT 0,
    rejected INTEGER NOT NULL DEFAULT 0,
    already_in_crm INTEGER NOT NULL DEFAULT 0,
    searches INTEGER NOT NULL DEFAULT 0,
    units INTEGER NOT NULL DEFAULT 0,
    queries JSONB NOT NULL DEFAULT '[]'::jsonb,   -- planned searches for this run, in order
    next_query INTEGER NOT NULL DEFAULT 0,        -- checkpoint: index of the next search to run
    message TEXT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at TIMESTAMPTZ,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS yt_runs_one_running ON public.yt_runs (agency_id) WHERE status = 'running';
CREATE INDEX IF NOT EXISTS yt_runs_agency_started ON public.yt_runs (agency_id, started_at DESC);

-- 3. Every YouTube search made, so searches rotate instead of repeating.
CREATE TABLE IF NOT EXISTS public.yt_search_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    run_id UUID REFERENCES public.yt_runs(id) ON DELETE SET NULL,
    query TEXT NOT NULL,
    search_type TEXT NOT NULL,               -- 'seed_theme' | 'industry' | 'fresh'
    region TEXT,
    results INTEGER NOT NULL DEFAULT 0,
    new_channels INTEGER NOT NULL DEFAULT 0,
    already_seen INTEGER NOT NULL DEFAULT 0,
    error TEXT,
    searched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS yt_search_history_agency_query ON public.yt_search_history (agency_id, lower(query), searched_at DESC);

-- 4. One prospect per discovered channel, with its latest qualification and the evidence behind it.
CREATE TABLE IF NOT EXISTS public.yt_prospects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    channel_row_id UUID NOT NULL REFERENCES public.yt_channels(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('qualified', 'needs_review', 'rejected', 'already_in_crm', 'converted', 'error')),
    category TEXT NOT NULL CHECK (category IN ('high', 'potential', 'review', 'rejected')),
    score INTEGER NOT NULL,
    breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,       -- per criterion: { key, label, score, max, evidence[] }
    missing JSONB NOT NULL DEFAULT '[]'::jsonb,
    rejection_reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
    company_name TEXT,
    company_website TEXT,
    company_status TEXT,                                -- Verified | Likely | Unverified | Not Found
    founder_name TEXT,
    founder_title TEXT,
    founder_status TEXT,
    founder_evidence TEXT,
    industry TEXT,
    country TEXT,
    country_status TEXT,                                -- Likely | Unknown
    production_opportunity TEXT,
    crm_match JSONB,                                    -- { guestId, company, matchedBy }
    discovered_via TEXT,                                -- the search that found it
    run_id UUID REFERENCES public.yt_runs(id) ON DELETE SET NULL,
    first_discovered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_qualified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (agency_id, channel_row_id)
);
CREATE INDEX IF NOT EXISTS yt_prospects_agency_status_score ON public.yt_prospects (agency_id, status, score DESC);

-- Access: only staff (not client logins) of the same agency
ALTER TABLE public.yt_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yt_search_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yt_prospects ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['yt_runs', 'yt_search_history', 'yt_prospects'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_agency_all', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated
         USING (agency_id IN (SELECT agency_id FROM public.profiles WHERE id = auth.uid() AND role <> ''client''))
         WITH CHECK (agency_id IN (SELECT agency_id FROM public.profiles WHERE id = auth.uid() AND role <> ''client''))',
      t || '_agency_all', t
    );
  END LOOP;
END $$;
