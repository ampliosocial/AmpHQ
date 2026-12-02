-- =========================================================================
-- OUTBOX (people from Contacts with an email, and their 5-email sequence)
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Safe to run more than once.
--
-- outbox_sets:   one row per named Outbox set ("Warm · 2 Dec 2026").
-- outbox_people: one row per person, copied from Contacts (name, designation,
--                email, links, the company's notes and mail angle), with
--                5 subjects, 5 email bodies and a status (new, written, approved).
-- Rows are copies, so deleting a contact set never deletes written emails.
-- Only the app's server reads and writes these tables.
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.outbox_sets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS outbox_sets_agency_idx ON public.outbox_sets (agency_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.outbox_people (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    set_id UUID NOT NULL REFERENCES public.outbox_sets(id) ON DELETE CASCADE,
    guest_id UUID,                      -- the person in Contacts (no link, so Contacts deletes don't touch this)
    contact_set_id UUID,
    position INTEGER NOT NULL DEFAULT 0,
    company TEXT DEFAULT '',
    website TEXT DEFAULT '',
    youtube TEXT DEFAULT '',
    company_linkedin TEXT DEFAULT '',
    person TEXT DEFAULT '',
    first_name TEXT DEFAULT '',
    last_name TEXT DEFAULT '',
    designation TEXT DEFAULT '',
    email TEXT DEFAULT '',
    email_status TEXT DEFAULT '',       -- Verified | Risky
    linkedin TEXT DEFAULT '',
    is_prime_poc BOOLEAN DEFAULT FALSE,
    notes TEXT DEFAULT '',              -- the company's notes and mail angle from the review
    subject_1 TEXT DEFAULT '', subject_2 TEXT DEFAULT '', subject_3 TEXT DEFAULT '', subject_4 TEXT DEFAULT '', subject_5 TEXT DEFAULT '',
    body_1 TEXT DEFAULT '', body_2 TEXT DEFAULT '', body_3 TEXT DEFAULT '', body_4 TEXT DEFAULT '', body_5 TEXT DEFAULT '',
    status TEXT DEFAULT 'new',          -- new | written | approved
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS outbox_people_set_guest_idx ON public.outbox_people (set_id, guest_id) WHERE guest_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS outbox_people_set_idx ON public.outbox_people (agency_id, set_id, position);
CREATE INDEX IF NOT EXISTS outbox_people_guest_idx ON public.outbox_people (agency_id, guest_id);

ALTER TABLE public.outbox_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outbox_people ENABLE ROW LEVEL SECURITY;
-- No policies on purpose: the browser never reads these tables directly.

NOTIFY pgrst, 'reload schema';
