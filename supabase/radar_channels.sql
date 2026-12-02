-- =========================================================================
-- YOUTUBE RADAR (channels uploaded from the Feelz Bot YouTube Radar export)
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Safe to run more than once.
--
-- One row per channel per agency. The list columns are kept small so the
-- Radar page loads quickly; the long text (why it fits, watch out, about,
-- latest video) sits in `extra` and is read only when a row is opened.
-- Only the app's server reads and writes this table.
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.radar_channels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    channel_key TEXT NOT NULL,            -- the channel link, normalised (one row per channel)
    lane TEXT NOT NULL DEFAULT 'review',  -- review | qualified | skipped | not_fit | added
    name TEXT NOT NULL DEFAULT '',
    company TEXT DEFAULT '',
    kind TEXT DEFAULT '',                 -- company | creator | professional | unclear
    tier TEXT DEFAULT '',                 -- A | B | C
    score INTEGER,
    format TEXT DEFAULT '',
    country TEXT DEFAULT '',
    subscribers BIGINT,
    total_videos INTEGER,
    long_n INTEGER,
    shorts_n INTEGER,
    median_minutes NUMERIC,
    rhythm TEXT DEFAULT '',
    last_upload TEXT DEFAULT '',          -- as exported: Today, Yesterday, 3 days ago
    latest_days INTEGER,
    url TEXT NOT NULL DEFAULT '',
    website TEXT DEFAULT '',
    linkedin TEXT DEFAULT '',
    email TEXT DEFAULT '',
    extra JSONB NOT NULL DEFAULT '{}'::jsonb,
    added_set_id UUID,                    -- the Sorting Library set it was added to
    uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (agency_id, channel_key)
);

CREATE INDEX IF NOT EXISTS radar_channels_lane_idx
  ON public.radar_channels (agency_id, lane, score DESC);

ALTER TABLE public.radar_channels ENABLE ROW LEVEL SECURITY;
-- No policies on purpose: the browser never reads this table directly.

NOTIFY pgrst, 'reload schema';
