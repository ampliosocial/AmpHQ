import type { Guest } from '@/types/crm';

/**
 * Set library pages (Sorting Library, Lead Sets) only show per-set counts:
 * totals, tiers and statuses. They never display or save a lead's raw import
 * row, notes or full classifier output, so those are left out to cut the
 * download from megabytes to kilobytes. The set pages themselves still get
 * the full data.
 */
export function slimGuestsForLibrary(guests: Guest[]): Guest[] {
  return guests.map((g) => ({
    ...g,
    notes: '',
    raw_data: undefined,
    yt_classification: g.yt_classification?.tier
      ? ({ tier: g.yt_classification.tier } as Guest['yt_classification'])
      : undefined,
  }));
}
