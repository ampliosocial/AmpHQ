-- =========================================================================
-- CLIENT PORTAL: tables + safe access rules
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Safe to run more than once. Replaces the open rules in portal_migration.sql.
--
-- How access works after this:
--   * The app's server reads and writes these tables with the service key and
--     checks who is asking (staff vs. which client) before every action.
--   * Direct database access from a browser is limited to staff accounts.
--     Client logins get no direct access at all, so one client can never
--     read another client's calendar, files, reviews or messages.
-- =========================================================================

-- 1. Tables (created only if missing)
CREATE TABLE IF NOT EXISTS public.portal_projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID REFERENCES public.agencies(id) ON DELETE CASCADE,
    client_id UUID REFERENCES public.guests(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    type TEXT NOT NULL,
    status TEXT DEFAULT 'In Production' NOT NULL,
    progress INT DEFAULT 0,
    due_date DATE,
    assigned_editor TEXT DEFAULT 'Unassigned',
    current_milestone TEXT DEFAULT '',
    revisions_count INT DEFAULT 0,
    total_revisions INT DEFAULT 3,
    quantity INT DEFAULT 1,
    description TEXT DEFAULT '',
    deliverables JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.portal_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID REFERENCES public.agencies(id) ON DELETE CASCADE,
    client_id UUID REFERENCES public.guests(id) ON DELETE CASCADE,
    project_id UUID REFERENCES public.portal_projects(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    category TEXT DEFAULT 'General',
    size TEXT DEFAULT '0 MB',
    file_type TEXT DEFAULT 'file',
    file_url TEXT DEFAULT '',
    uploaded_by TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.portal_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID REFERENCES public.agencies(id) ON DELETE CASCADE,
    client_id UUID REFERENCES public.guests(id) ON DELETE CASCADE,
    project_id UUID REFERENCES public.portal_projects(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    version TEXT DEFAULT 'v1.0',
    project_name TEXT DEFAULT '',
    submitted_date DATE DEFAULT CURRENT_DATE,
    duration TEXT DEFAULT '',
    status TEXT DEFAULT 'pending_review',
    thumbnail_url TEXT DEFAULT '',
    video_url TEXT DEFAULT '',
    feedback_notes JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.portal_message_threads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID REFERENCES public.agencies(id) ON DELETE CASCADE,
    client_id UUID REFERENCES public.guests(id) ON DELETE CASCADE,
    subject TEXT NOT NULL,
    project TEXT DEFAULT '',
    last_message TEXT DEFAULT '',
    last_message_at TIMESTAMPTZ DEFAULT NOW(),
    unread_count INT DEFAULT 0,
    status TEXT DEFAULT 'open',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.portal_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    thread_id UUID REFERENCES public.portal_message_threads(id) ON DELETE CASCADE,
    client_id UUID REFERENCES public.guests(id) ON DELETE CASCADE,
    sender TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    content TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.portal_content_calendar (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID REFERENCES public.agencies(id) ON DELETE CASCADE,
    client_id UUID REFERENCES public.guests(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    publish_date DATE NOT NULL,
    publish_time TEXT DEFAULT '18:00',
    platform TEXT NOT NULL,
    content_type TEXT DEFAULT 'YouTube Long-Form',
    status TEXT DEFAULT 'ready_to_upload',
    file_id UUID REFERENCES public.portal_files(id) ON DELETE SET NULL,
    project TEXT DEFAULT '',
    caption TEXT DEFAULT '',
    hashtags JSONB DEFAULT '[]'::jsonb,
    instructions TEXT DEFAULT '',
    thumbnail_url TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Columns the app writes that the first version did not have
ALTER TABLE public.portal_files ADD COLUMN IF NOT EXISTS deliverables JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.portal_content_calendar ADD COLUMN IF NOT EXISTS file_ref TEXT DEFAULT '';
ALTER TABLE public.portal_content_calendar ADD COLUMN IF NOT EXISTS caption TEXT DEFAULT '';
ALTER TABLE public.portal_content_calendar ADD COLUMN IF NOT EXISTS hashtags JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.portal_content_calendar ADD COLUMN IF NOT EXISTS thumbnail_url TEXT DEFAULT '';
ALTER TABLE public.portal_content_calendar ADD COLUMN IF NOT EXISTS instructions TEXT DEFAULT '';

-- Faster per-client lookups
CREATE INDEX IF NOT EXISTS portal_projects_client_idx ON public.portal_projects (client_id);
CREATE INDEX IF NOT EXISTS portal_files_client_idx ON public.portal_files (client_id);
CREATE INDEX IF NOT EXISTS portal_reviews_client_idx ON public.portal_reviews (client_id);
CREATE INDEX IF NOT EXISTS portal_threads_client_idx ON public.portal_message_threads (client_id);
CREATE INDEX IF NOT EXISTS portal_messages_client_idx ON public.portal_messages (client_id);
CREATE INDEX IF NOT EXISTS portal_calendar_client_idx ON public.portal_content_calendar (client_id, publish_date);

-- 3. "Is this signed-in user internal staff?" (runs with owner rights so it
--    can read profiles without tripping the profiles table's own rules)
CREATE OR REPLACE FUNCTION public.is_portal_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role::text IN ('agency_owner', 'super_admin', 'manager', 'editor')
  );
$$;

REVOKE ALL ON FUNCTION public.is_portal_staff() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_portal_staff() TO authenticated;

-- 4. Row level security: staff only (clients go through the app's server)
ALTER TABLE public.portal_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_message_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_content_calendar ENABLE ROW LEVEL SECURITY;

-- Remove the old "any signed-in user can do anything" rules
DROP POLICY IF EXISTS portal_projects_policy ON public.portal_projects;
DROP POLICY IF EXISTS portal_files_policy ON public.portal_files;
DROP POLICY IF EXISTS portal_reviews_policy ON public.portal_reviews;
DROP POLICY IF EXISTS portal_threads_policy ON public.portal_message_threads;
DROP POLICY IF EXISTS portal_messages_policy ON public.portal_messages;
DROP POLICY IF EXISTS portal_content_calendar_policy ON public.portal_content_calendar;

DROP POLICY IF EXISTS portal_projects_staff ON public.portal_projects;
DROP POLICY IF EXISTS portal_files_staff ON public.portal_files;
DROP POLICY IF EXISTS portal_reviews_staff ON public.portal_reviews;
DROP POLICY IF EXISTS portal_threads_staff ON public.portal_message_threads;
DROP POLICY IF EXISTS portal_messages_staff ON public.portal_messages;
DROP POLICY IF EXISTS portal_calendar_staff ON public.portal_content_calendar;

CREATE POLICY portal_projects_staff ON public.portal_projects
  FOR ALL TO authenticated USING (public.is_portal_staff()) WITH CHECK (public.is_portal_staff());
CREATE POLICY portal_files_staff ON public.portal_files
  FOR ALL TO authenticated USING (public.is_portal_staff()) WITH CHECK (public.is_portal_staff());
CREATE POLICY portal_reviews_staff ON public.portal_reviews
  FOR ALL TO authenticated USING (public.is_portal_staff()) WITH CHECK (public.is_portal_staff());
CREATE POLICY portal_threads_staff ON public.portal_message_threads
  FOR ALL TO authenticated USING (public.is_portal_staff()) WITH CHECK (public.is_portal_staff());
CREATE POLICY portal_messages_staff ON public.portal_messages
  FOR ALL TO authenticated USING (public.is_portal_staff()) WITH CHECK (public.is_portal_staff());
CREATE POLICY portal_calendar_staff ON public.portal_content_calendar
  FOR ALL TO authenticated USING (public.is_portal_staff()) WITH CHECK (public.is_portal_staff());

-- 5. Make the app see the new columns straight away
NOTIFY pgrst, 'reload schema';

-- 6. Video title the client copies when uploading (added 2026-11-11)
ALTER TABLE public.portal_content_calendar ADD COLUMN IF NOT EXISTS video_title TEXT DEFAULT '';
NOTIFY pgrst, 'reload schema';
