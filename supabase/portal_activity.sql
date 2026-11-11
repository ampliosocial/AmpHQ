-- =========================================================================
-- CLIENT ACTIVITY (for the notification bell)
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Safe to run more than once.
--
-- One short row each time a client signs in, plays a video or downloads.
-- Rows older than 90 days are removed by the app.
-- Only the app's server writes this table; staff can read it.
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.portal_activity (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID REFERENCES public.guests(id) ON DELETE CASCADE,
    user_id UUID,
    event TEXT NOT NULL,          -- sign_in | play_video | download
    label TEXT DEFAULT '',        -- post title or file name
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS portal_activity_created_idx ON public.portal_activity (created_at DESC);

ALTER TABLE public.portal_activity ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS portal_activity_staff_read ON public.portal_activity;
CREATE POLICY portal_activity_staff_read ON public.portal_activity
  FOR SELECT TO authenticated USING (public.is_portal_staff());

-- Video title the client copies when uploading (in case it wasn't added yet)
ALTER TABLE public.portal_content_calendar ADD COLUMN IF NOT EXISTS video_title TEXT DEFAULT '';

NOTIFY pgrst, 'reload schema';
