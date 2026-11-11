-- Saved "Find People" filters for the Oppora integration (Lead Pipeline).
-- Shared by everyone in the same agency. Safe to run more than once.

CREATE TABLE IF NOT EXISTS public.oppora_people_filters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
    -- { managementLevels, departments, titles, leadLimit, countries, excludeLocations, experience, fallback? }
    filters JSONB NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    creator_name TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One name per agency, so saving with an existing name updates that filter.
CREATE UNIQUE INDEX IF NOT EXISTS oppora_people_filters_agency_name
    ON public.oppora_people_filters (agency_id, lower(name));

ALTER TABLE public.oppora_people_filters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS oppora_people_filters_agency_all ON public.oppora_people_filters;
CREATE POLICY oppora_people_filters_agency_all ON public.oppora_people_filters
    FOR ALL TO authenticated
    USING (agency_id IN (SELECT agency_id FROM public.profiles WHERE id = auth.uid()))
    WITH CHECK (agency_id IN (SELECT agency_id FROM public.profiles WHERE id = auth.uid()));
