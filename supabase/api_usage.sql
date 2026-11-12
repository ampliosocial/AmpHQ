-- =========================================================================
-- API USAGE (YouTube Data API quota counter for the sidebar)
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Safe to run more than once.
--
-- Google does not let an app read how much YouTube quota is left, so the app
-- counts what it spends: one row per provider per day (Pacific time, the day
-- Google resets the quota). Only the app's server reads and writes this.
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.api_usage (
    provider TEXT NOT NULL,       -- youtube
    day DATE NOT NULL,
    units INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (provider, day)
);

ALTER TABLE public.api_usage ENABLE ROW LEVEL SECURITY;

-- Adds units in one step, so two requests at once can't overwrite each other
CREATE OR REPLACE FUNCTION public.increment_api_usage(p_provider TEXT, p_day DATE, p_units INTEGER)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.api_usage (provider, day, units, updated_at)
  VALUES (p_provider, p_day, GREATEST(p_units, 0), NOW())
  ON CONFLICT (provider, day)
  DO UPDATE SET units = public.api_usage.units + GREATEST(EXCLUDED.units, 0), updated_at = NOW();
$$;

REVOKE ALL ON FUNCTION public.increment_api_usage(TEXT, DATE, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_api_usage(TEXT, DATE, INTEGER) TO service_role;

NOTIFY pgrst, 'reload schema';
