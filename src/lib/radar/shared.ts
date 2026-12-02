/**
 * YouTube Radar: the channels exported from Feelz Bot's YouTube Radar (Excel), uploaded so the whole team
 * can see them. Shared between the browser and the server; no server-only imports here.
 */

/** The four lists, named and ordered as in Feelz Bot. Added channels leave these lists. */
export const RADAR_LANES = [
  ['review', 'Needs review'],
  ['qualified', 'Waiting'],
  ['skipped', 'Skipped'],
  ['not_fit', 'Not a fit'],
] as const;
export type RadarLane = (typeof RADAR_LANES)[number][0];
export const isRadarLane = (v: unknown): v is RadarLane => RADAR_LANES.some(([k]) => k === v);

/**
 * Where a channel goes after Radar: Add puts it in Warm ('added'); moving it into a named Warm Leads list
 * makes it 'listed'. Lane values need no database change.
 */
export type RadarListKey = RadarLane | 'added';
export const isRadarListKey = (v: unknown): v is RadarListKey => v === 'added' || isRadarLane(v);

/** One channel as the list shows it (the long text is loaded only when a row is opened). */
export interface RadarChannel {
  id: string;
  lane: RadarLane | 'added' | 'listed';
  name: string;
  company: string;
  kind: string;
  tier: string;
  score: number | null;
  format: string;
  country: string;
  subscribers: number | null;
  total_videos: number | null;
  long_n: number | null;
  shorts_n: number | null;
  median_minutes: number | null;
  rhythm: string;
  last_upload: string;
  latest_days: number | null;
  url: string;
  website: string;
  linkedin: string;
  email: string;
}

/** The long text, read when a row is opened, and kept for the Excel export. */
export interface RadarExtra {
  shorts_share?: string;
  last_upload_date?: string;
  latest_title?: string;
  latest_url?: string;
  why_it_fits?: string;
  watch_out?: string;
  about?: string;
  found_by?: string;
  first_found?: string;
}

/** A channel read from the uploaded Excel, ready to save. */
export type RadarInput = Omit<RadarChannel, 'id' | 'lane'> & { channel_key: string; extra: RadarExtra };

export const RADAR_COLUMNS = [
  'id', 'lane', 'name', 'company', 'kind', 'tier', 'score', 'format', 'country', 'subscribers', 'total_videos',
  'long_n', 'shorts_n', 'median_minutes', 'rhythm', 'last_upload', 'latest_days', 'url', 'website', 'linkedin', 'email',
].join(', ');

/** Most channels one upload may carry. */
export const RADAR_MAX_ROWS = 5000;
