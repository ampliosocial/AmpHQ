-- =========================================================================
-- WARM SET ACCESS (who can open a Warm set)
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Safe to run more than once. Needs warm_leads.sql first.
--
-- allowed_user_ids empty (NULL) = everyone on the team can open the set.
-- Otherwise only these people, the person who made it, and super admins.
-- =========================================================================

ALTER TABLE public.warm_lists ADD COLUMN IF NOT EXISTS allowed_user_ids UUID[];

NOTIFY pgrst, 'reload schema';
