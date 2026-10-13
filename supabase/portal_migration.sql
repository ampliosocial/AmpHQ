-- =========================================================================
-- PORTAL WORKSPACES SCHEMA MIGRATION
-- Run this in Supabase SQL editor to create persistent portal records
-- =========================================================================

-- 1. Portal Projects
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

-- 2. Portal Files & Deliverables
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

-- 3. Portal Reviews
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

-- 4. Portal Message Threads & Messages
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
    sender TEXT NOT NULL, -- 'client' or 'agency'
    sender_name TEXT NOT NULL,
    content TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Portal Content & Publishing Calendar (Upload Schedule for Client)
CREATE TABLE IF NOT EXISTS public.portal_content_calendar (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID REFERENCES public.agencies(id) ON DELETE CASCADE,
    client_id UUID REFERENCES public.guests(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    publish_date DATE NOT NULL,
    publish_time TEXT DEFAULT '18:00',
    platform TEXT NOT NULL, -- 'youtube', 'instagram', 'tiktok', 'podcast', 'linkedin', 'x'
    content_type TEXT DEFAULT 'YouTube Long-Form',
    status TEXT DEFAULT 'ready_to_upload', -- 'ready_to_upload', 'scheduled', 'uploaded', 'draft'
    file_id UUID REFERENCES public.portal_files(id) ON DELETE SET NULL,
    project TEXT DEFAULT '',
    caption TEXT DEFAULT '',
    hashtags JSONB DEFAULT '[]'::jsonb,
    instructions TEXT DEFAULT '',
    thumbnail_url TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS setup
ALTER TABLE public.portal_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_message_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portal_content_calendar ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
    CREATE POLICY portal_projects_policy ON public.portal_projects FOR ALL TO authenticated USING (true) WITH CHECK (true);
    CREATE POLICY portal_files_policy ON public.portal_files FOR ALL TO authenticated USING (true) WITH CHECK (true);
    CREATE POLICY portal_reviews_policy ON public.portal_reviews FOR ALL TO authenticated USING (true) WITH CHECK (true);
    CREATE POLICY portal_threads_policy ON public.portal_message_threads FOR ALL TO authenticated USING (true) WITH CHECK (true);
    CREATE POLICY portal_messages_policy ON public.portal_messages FOR ALL TO authenticated USING (true) WITH CHECK (true);
    CREATE POLICY portal_content_calendar_policy ON public.portal_content_calendar FOR ALL TO authenticated USING (true) WITH CHECK (true);
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
