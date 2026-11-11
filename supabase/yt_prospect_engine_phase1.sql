-- YouTube Prospect Engine, phase 1: seed playlists, channel library, API usage and activity.
-- Every table is scoped to an agency. Safe to run more than once.
--
-- Data from the YouTube API (titles, descriptions, stats) is kept apart from CRM-owned data and
-- carries api_fetched_at, so it can be refreshed or removed within YouTube's 30-day storage rule.

-- 1. Seed playlists the user imported
CREATE TABLE IF NOT EXISTS public.yt_seed_playlists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    playlist_id TEXT NOT NULL,                -- YouTube playlist id, e.g. PLxxxx
    title TEXT,
    owner_channel_title TEXT,
    url TEXT NOT NULL,
    video_count INTEGER NOT NULL DEFAULT 0,
    channel_count INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    last_synced_at TIMESTAMPTZ,
    last_error TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (agency_id, playlist_id)
);

-- 2. One row per YouTube channel (seed or discovered), never duplicated
CREATE TABLE IF NOT EXISTS public.yt_channels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    channel_id TEXT NOT NULL,                 -- stable YouTube channel id, e.g. UCxxxx
    source TEXT NOT NULL DEFAULT 'seed' CHECK (source IN ('seed', 'discovered')),
    -- From the YouTube API
    title TEXT,
    description TEXT,
    custom_url TEXT,
    thumbnail_url TEXT,
    published_at TIMESTAMPTZ,
    subscriber_count BIGINT,                  -- null when the channel hides it
    subscribers_hidden BOOLEAN NOT NULL DEFAULT false,
    video_count INTEGER,
    view_count BIGINT,
    declared_country TEXT,                    -- the country the owner typed in; not proof of location
    keywords TEXT,
    uploads_playlist_id TEXT,
    last_upload_at TIMESTAMPTZ,
    recent_videos JSONB NOT NULL DEFAULT '[]'::jsonb,   -- [{ id, title, published_at }]
    links JSONB NOT NULL DEFAULT '[]'::jsonb,           -- URLs found in the channel description
    website TEXT,                                       -- first non-social link in the description
    api_fetched_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (agency_id, channel_id)
);
CREATE INDEX IF NOT EXISTS yt_channels_agency_source ON public.yt_channels (agency_id, source);
CREATE INDEX IF NOT EXISTS yt_channels_api_fetched ON public.yt_channels (agency_id, api_fetched_at);

-- 3. Which channels each playlist contains, with that channel's videos in the playlist
CREATE TABLE IF NOT EXISTS public.yt_playlist_channels (
    playlist_row_id UUID NOT NULL REFERENCES public.yt_seed_playlists(id) ON DELETE CASCADE,
    channel_row_id UUID NOT NULL REFERENCES public.yt_channels(id) ON DELETE CASCADE,
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    videos JSONB NOT NULL DEFAULT '[]'::jsonb,           -- [{ id, title, published_at }]
    added_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (playlist_row_id, channel_row_id)
);
CREATE INDEX IF NOT EXISTS yt_playlist_channels_channel ON public.yt_playlist_channels (channel_row_id);

-- 4. YouTube API units used per day (YouTube's day runs on Pacific time)
CREATE TABLE IF NOT EXISTS public.yt_api_usage (
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    usage_date DATE NOT NULL,
    units INTEGER NOT NULL DEFAULT 0,
    search_calls INTEGER NOT NULL DEFAULT 0,
    requests INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (agency_id, usage_date)
);

-- Adds to today's usage in one step, so parallel requests never lose counts.
CREATE OR REPLACE FUNCTION public.yt_add_api_usage(p_agency_id UUID, p_usage_date DATE, p_units INTEGER, p_search_calls INTEGER, p_requests INTEGER)
RETURNS VOID
LANGUAGE sql
SECURITY INVOKER
AS $$
    INSERT INTO public.yt_api_usage (agency_id, usage_date, units, search_calls, requests)
    VALUES (p_agency_id, p_usage_date, p_units, p_search_calls, p_requests)
    ON CONFLICT (agency_id, usage_date) DO UPDATE
    SET units = public.yt_api_usage.units + EXCLUDED.units,
        search_calls = public.yt_api_usage.search_calls + EXCLUDED.search_calls,
        requests = public.yt_api_usage.requests + EXCLUDED.requests;
$$;

-- 5. Activity feed (playlist synced, quota reached, errors, ...)
CREATE TABLE IF NOT EXISTS public.yt_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    message TEXT NOT NULL,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS yt_events_agency_created ON public.yt_events (agency_id, created_at DESC);

-- Access: only staff (not client logins) of the same agency
ALTER TABLE public.yt_seed_playlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yt_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yt_playlist_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yt_api_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yt_events ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['yt_seed_playlists', 'yt_channels', 'yt_playlist_channels', 'yt_api_usage', 'yt_events'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_agency_all', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated
         USING (agency_id IN (SELECT agency_id FROM public.profiles WHERE id = auth.uid() AND role <> ''client''))
         WITH CHECK (agency_id IN (SELECT agency_id FROM public.profiles WHERE id = auth.uid() AND role <> ''client''))',
      t || '_agency_all', t
    );
  END LOOP;
END $$;
