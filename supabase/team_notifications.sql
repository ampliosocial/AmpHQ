-- =========================================================================
-- TEAM NOTIFICATIONS (for the notification bell)
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Safe to run more than once.
--
-- One row per person to notify, e.g. when a set owner gives someone access:
--   the person who got access sees  "Akarsh gave you access to <set>"
--   the person who gave it sees      "You have given access to Vaibhav on <set>"
-- Rows older than 90 days are removed by the app.
-- Only the app's server writes this table; each person can read only their own rows.
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.team_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,  -- who sees it
    actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,          -- who did it
    kind TEXT NOT NULL,           -- access_received | access_given
    message TEXT NOT NULL,
    link TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS team_notifications_user_idx
  ON public.team_notifications (user_id, created_at DESC);

ALTER TABLE public.team_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS team_notifications_own_read ON public.team_notifications;
CREATE POLICY team_notifications_own_read ON public.team_notifications
  FOR SELECT TO authenticated USING (user_id = auth.uid());

NOTIFY pgrst, 'reload schema';
