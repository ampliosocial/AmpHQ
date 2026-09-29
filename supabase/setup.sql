-- =========================================================================
-- GREENROOM MULTI-TENANT DATABASE SCHEMA & SETUP
-- Run this script in the Supabase SQL Editor (https://supabase.com/dashboard/project/qmjfvvvbgoyyvhjgovfh/sql)
-- =========================================================================

-- 1. Create Enums
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('super_admin', 'agency_owner', 'editor', 'client');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE request_status AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE action_type AS ENUM ('CREATE', 'UPDATE', 'DELETE', 'BULK_IMPORT');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. Agencies Table (Multi-tenant root)
CREATE TABLE IF NOT EXISTS public.agencies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Profiles Table (Extended user metadata)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    agency_id UUID REFERENCES public.agencies(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    role user_role DEFAULT 'agency_owner' NOT NULL,
    assigned_channels TEXT[] DEFAULT '{}',
    can_direct_publish BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Lead Sets Table (Batches / Groups)
CREATE TABLE IF NOT EXISTS public.lead_sets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID REFERENCES public.agencies(id) ON DELETE CASCADE NOT NULL,
    set_name TEXT NOT NULL,
    set_number INT NOT NULL,
    created_by UUID REFERENCES public.profiles(id),
    creator_name TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Master Guests Table (Canonical State)
CREATE TABLE IF NOT EXISTS public.guests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID REFERENCES public.agencies(id) ON DELETE CASCADE NOT NULL,
    set_id UUID REFERENCES public.lead_sets(id) ON DELETE SET NULL,
    set_name TEXT DEFAULT '',
    set_number INT,
    name TEXT NOT NULL,
    company TEXT DEFAULT '',
    website TEXT DEFAULT '',
    youtube TEXT DEFAULT '',
    linkedin TEXT DEFAULT '',
    email TEXT DEFAULT '',
    episode TEXT DEFAULT '',
    episode_link TEXT DEFAULT '',
    confidence TEXT DEFAULT 'Medium',
    icp_tier TEXT DEFAULT 'unmapped',
    outreach_channel TEXT DEFAULT 'unmapped',
    role TEXT DEFAULT '',
    status TEXT DEFAULT 'new',
    touches JSONB DEFAULT '[]'::jsonb,
    notes TEXT DEFAULT '',
    created_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on lead_sets
ALTER TABLE public.lead_sets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS lead_sets_read ON public.lead_sets;
CREATE POLICY lead_sets_read ON public.lead_sets FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS lead_sets_write ON public.lead_sets;
CREATE POLICY lead_sets_write ON public.lead_sets FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 5. Staging Queue Table (Change Requests for Editors)
CREATE TABLE IF NOT EXISTS public.change_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID REFERENCES public.agencies(id) ON DELETE CASCADE NOT NULL,
    guest_id UUID REFERENCES public.guests(id) ON DELETE CASCADE,
    author_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    action_type action_type NOT NULL,
    proposed_data JSONB NOT NULL,
    diff_summary JSONB DEFAULT '{}'::jsonb,
    status request_status DEFAULT 'pending' NOT NULL,
    rejection_reason TEXT,
    reviewed_by UUID REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Enable Row Level Security
ALTER TABLE public.agencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.change_requests ENABLE ROW LEVEL SECURITY;

-- 7. RLS Policies
-- Agencies Policies
DROP POLICY IF EXISTS agencies_read_policy ON public.agencies;
CREATE POLICY agencies_read_policy ON public.agencies
    FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS agencies_insert_policy ON public.agencies;
CREATE POLICY agencies_insert_policy ON public.agencies
    FOR INSERT TO authenticated WITH CHECK (true);

-- Profiles Policies
DROP POLICY IF EXISTS profiles_select_policy ON public.profiles;
CREATE POLICY profiles_select_policy ON public.profiles
    FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS profiles_insert_policy ON public.profiles;
CREATE POLICY profiles_insert_policy ON public.profiles
    FOR INSERT TO authenticated WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS profiles_update_policy ON public.profiles;
CREATE POLICY profiles_update_policy ON public.profiles
    FOR UPDATE TO authenticated USING (id = auth.uid());

-- Guests Policies
DROP POLICY IF EXISTS guests_tenant_read ON public.guests;
CREATE POLICY guests_tenant_read ON public.guests
    FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS guests_admin_write ON public.guests;
CREATE POLICY guests_admin_write ON public.guests
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Change Requests Policies
DROP POLICY IF EXISTS change_requests_read ON public.change_requests;
CREATE POLICY change_requests_read ON public.change_requests
    FOR SELECT USING (
        agency_id IN (SELECT agency_id FROM public.profiles WHERE id = auth.uid())
        AND (
            (SELECT role FROM public.profiles WHERE id = auth.uid()) IN ('super_admin', 'agency_owner')
            OR author_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS change_requests_insert ON public.change_requests;
CREATE POLICY change_requests_insert ON public.change_requests
    FOR INSERT WITH CHECK (
        agency_id IN (SELECT agency_id FROM public.profiles WHERE id = auth.uid())
        AND author_id = auth.uid()
    );

-- 8. Stored Procedure for Approving Change Requests Atomically
CREATE OR REPLACE FUNCTION public.approve_change_request(
    p_request_id UUID, 
    p_reviewer_id UUID
)
RETURNS JSONB AS $$
DECLARE
    v_req RECORD;
    v_result_guest_id UUID;
BEGIN
    SELECT * INTO v_req 
    FROM public.change_requests 
    WHERE id = p_request_id AND status = 'pending'
    FOR UPDATE;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Change request not found or already processed.';
    END IF;

    IF v_req.action_type = 'UPDATE' THEN
        UPDATE public.guests 
        SET 
            name = COALESCE((v_req.proposed_data->>'name'), name),
            company = COALESCE((v_req.proposed_data->>'company'), company),
            website = COALESCE((v_req.proposed_data->>'website'), website),
            youtube = COALESCE((v_req.proposed_data->>'youtube'), youtube),
            linkedin = COALESCE((v_req.proposed_data->>'linkedin'), linkedin),
            email = COALESCE((v_req.proposed_data->>'email'), email),
            episode = COALESCE((v_req.proposed_data->>'episode'), episode),
            episode_link = COALESCE((v_req.proposed_data->>'episode_link'), episode_link),
            confidence = COALESCE((v_req.proposed_data->>'confidence'), confidence),
            icp_tier = COALESCE((v_req.proposed_data->>'icp_tier'), icp_tier),
            outreach_channel = COALESCE((v_req.proposed_data->>'outreach_channel'), outreach_channel),
            role = COALESCE((v_req.proposed_data->>'role'), role),
            status = COALESCE((v_req.proposed_data->>'status'), status),
            notes = COALESCE((v_req.proposed_data->>'notes'), notes),
            touches = COALESCE((v_req.proposed_data->'touches'), touches),
            updated_at = NOW()
        WHERE id = v_req.guest_id;
        v_result_guest_id := v_req.guest_id;

    ELSIF v_req.action_type = 'CREATE' THEN
        INSERT INTO public.guests (
            agency_id, name, company, website, youtube, linkedin, 
            email, episode, episode_link, confidence, icp_tier, 
            outreach_channel, role, status, notes, touches, created_by
        ) VALUES (
            v_req.agency_id,
            v_req.proposed_data->>'name',
            COALESCE(v_req.proposed_data->>'company', ''),
            COALESCE(v_req.proposed_data->>'website', ''),
            COALESCE(v_req.proposed_data->>'youtube', ''),
            COALESCE(v_req.proposed_data->>'linkedin', ''),
            COALESCE(v_req.proposed_data->>'email', ''),
            COALESCE(v_req.proposed_data->>'episode', ''),
            COALESCE(v_req.proposed_data->>'episode_link', ''),
            COALESCE(v_req.proposed_data->>'confidence', 'Medium'),
            COALESCE(v_req.proposed_data->>'icp_tier', ''),
            COALESCE(v_req.proposed_data->>'outreach_channel', 'email'),
            COALESCE(v_req.proposed_data->>'role', ''),
            COALESCE(v_req.proposed_data->>'status', 'new'),
            COALESCE(v_req.proposed_data->>'notes', ''),
            COALESCE(v_req.proposed_data->'touches', '[]'::jsonb),
            v_req.author_id
        ) RETURNING id INTO v_result_guest_id;

    ELSIF v_req.action_type = 'DELETE' THEN
        DELETE FROM public.guests WHERE id = v_req.guest_id;
        v_result_guest_id := v_req.guest_id;
    END IF;

    UPDATE public.change_requests 
    SET 
        status = 'approved',
        reviewed_by = p_reviewer_id,
        updated_at = NOW()
    WHERE id = p_request_id;

    RETURN jsonb_build_object('success', true, 'guest_id', v_result_guest_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 9. Automatic Provisioning Trigger on User Signup / Creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_agency_id UUID;
BEGIN
  INSERT INTO public.agencies (name)
  VALUES (COALESCE(new.raw_user_meta_data->>'agency_name', 'Feelz Films Agency'))
  RETURNING id INTO v_agency_id;

  INSERT INTO public.profiles (id, agency_id, full_name, role, can_direct_publish)
  VALUES (
    new.id,
    v_agency_id,
    COALESCE(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    'agency_owner',
    TRUE
  );

  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
