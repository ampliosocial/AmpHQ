-- =========================================================================
-- WARM LEADS (named lists of YouTube Radar channels, reviewed Good / Bad / Skip)
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Safe to run more than once. Needs radar_channels.sql first.
--
-- warm_lists: one row per named list ("Radar · 2 Dec 2026 · US").
-- warm_leads: one row per channel in a list, with the review: rating, notes,
--             Prime POC, email status and stage. The channel's numbers are
--             copied in so a list opens without reading the Radar table.
-- Only the app's server reads and writes these tables.
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.warm_lists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS warm_lists_agency_idx ON public.warm_lists (agency_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.warm_leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    list_id UUID NOT NULL REFERENCES public.warm_lists(id) ON DELETE CASCADE,
    radar_channel_id UUID REFERENCES public.radar_channels(id) ON DELETE SET NULL,
    position INTEGER NOT NULL DEFAULT 0,
    name TEXT NOT NULL DEFAULT '',
    company TEXT DEFAULT '',
    kind TEXT DEFAULT '',
    tier TEXT DEFAULT '',
    format TEXT DEFAULT '',
    score INTEGER,
    country TEXT DEFAULT '',
    subscribers BIGINT,
    total_videos INTEGER,
    long_n INTEGER,
    shorts_n INTEGER,
    median_minutes NUMERIC,
    rhythm TEXT DEFAULT '',
    latest_days INTEGER,
    youtube TEXT DEFAULT '',
    website TEXT DEFAULT '',
    linkedin TEXT DEFAULT '',
    email TEXT DEFAULT '',
    rating TEXT DEFAULT '',             -- good | bad | skip | '' (unrated)
    notes TEXT DEFAULT '',
    prime_poc TEXT DEFAULT '',          -- "Name – Designation; Name – Designation"
    email_status TEXT DEFAULT '',       -- '' = not searched
    stage TEXT DEFAULT 'new',
    moved_set_id UUID,                  -- the Lead Set a Good lead was moved to
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS warm_leads_list_channel_idx
  ON public.warm_leads (list_id, radar_channel_id) WHERE radar_channel_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS warm_leads_list_idx ON public.warm_leads (agency_id, list_id, position);

ALTER TABLE public.warm_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warm_leads ENABLE ROW LEVEL SECURITY;
-- No policies on purpose: the browser never reads these tables directly.

NOTIFY pgrst, 'reload schema';
