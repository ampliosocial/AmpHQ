import type { Guest } from '@/types/crm';

/**
 * Set library pages (Sorting Library, Lead Sets) only show per-set counts:
 * totals, tiers and statuses. They never display or save a lead's raw import
 * row, notes or full classifier output, so those are left out to cut the
 * download from megabytes to kilobytes. The set pages themselves still get
 * the full data.
 */
export function slimGuestsForLibrary(guests: Guest[]): Guest[] {
  return guests.map(slimGuestForLibrary);
}

/**
 * The library only counts leads per set (tier, contacted, meeting, closed) and checks imports for
 * duplicates (company, name, website, YouTube, LinkedIn, email). Everything else is left out.
 */
export function slimGuestForLibrary(g: Guest): Guest {
  const tier = g.yt_classification?.tier;
  return {
    id: g.id,
    agency_id: g.agency_id,
    set_id: g.set_id,
    name: g.name,
    company: g.company,
    website: g.website,
    youtube: g.youtube,
    linkedin: g.linkedin,
    email: g.email,
    status: g.status,
    touches: g.touches,
    pipeline_type: g.pipeline_type,
    yt_classification: tier ? ({ tier } as Guest['yt_classification']) : undefined,
    _slim: true,
  } as Guest;
}

/** A lead without its heavy parts: notes, imported row, mail body and the full YouTube result (tier and verdict stay). */
export function slimGuest(g: Guest): Guest {
  return {
    ...g,
    notes: '',
    raw_data: undefined,
    mail_body: undefined,
    yt_classification: g.yt_classification?.tier
      ? ({ tier: g.yt_classification.tier, verdict: g.yt_classification.verdict } as Guest['yt_classification'])
      : undefined,
    _slim: true,
  };
}

/** Does this lead belong to the view: a set id, 'unassigned' (no set) or 'all'? */
export function inSetScope(g: Guest, scope: string | null | undefined): boolean {
  if (!scope || scope === 'all') return true;
  if (scope === 'unassigned') return !g.set_id;
  return g.set_id === scope;
}

/**
 * Set pages: full rows for the set being opened, summaries for every other set
 * (the browser loads a set's full rows when the user switches to it).
 * Without a set in the address everything is a summary.
 */
export function fullOnlyForSet(guests: Guest[], setId: string | null | undefined): Guest[] {
  if (setId === 'all') return guests;
  return guests.map((g) => (setId && inSetScope(g, setId) ? g : slimGuest(g)));
}
