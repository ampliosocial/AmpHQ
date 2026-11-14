export type UserRole = 'super_admin' | 'agency_owner' | 'manager' | 'editor' | 'client';
export type RequestStatus = 'pending' | 'approved' | 'rejected';
export type ActionType = 'CREATE' | 'UPDATE' | 'DELETE' | 'BULK_IMPORT';

export interface Agency {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  agency_id: string;
  full_name: string;
  role: UserRole;
  assigned_channels: string[];
  can_direct_publish: boolean;
  created_at: string;
  updated_at: string;
}

export interface LeadSet {
  id: string;
  agency_id: string;
  set_name: string;
  set_number: number;
  created_by?: string;
  creator_name?: string;
  created_at: string;
  updated_at: string;
  lead_count?: number;
  pipeline_type?: 'lead' | 'yt_sorting' | 'client_lead' | string;
  allowed_user_ids?: string[];
}

export interface Guest {
  id: string;
  agency_id: string;
  set_id?: string | null;
  set_name?: string | null;
  set_number?: number | null;
  name: string;
  company: string;
  website: string;
  youtube: string;
  linkedin: string;
  email: string;
  episode: string;
  episode_link: string;
  confidence: 'High' | 'Medium' | 'Low' | string;
  icp_tier: string;
  outreach_channel: string;
  role: string;
  status: 'new' | 'sent' | 'in-talk' | 'meeting' | 'converted' | 'rejected' | string;
  linkedin_status?: 'new' | 'sent' | 'in-talk' | 'meeting' | 'converted' | 'rejected' | string;
  touches: string[];
  linkedin_touches?: string[];
  notes: string;
  mail_body?: string;
  assigned_to?: string | null;
  assigned_name?: string | null;
  pipeline_type?: 'lead' | 'yt_sorting' | 'client_lead' | string;
  potential?: 'unmapped' | 'good' | 'special_case' | 'bad' | string;
  client_status?: 'active' | 'onboarding' | 'pending_payment' | 'paused' | 'churned' | string;
  client_services?: {
    podcast?: number;
    long_form?: number;
    short_form?: number;
    thumbnails?: number;
  };
  package_amount?: string;
  yt_classification?: YtClassificationResult;
  raw_data?: Record<string, string>;
  /** True when the page only sent a summary of this lead (no notes, imported row or full YouTube result); the set's full rows load when it is opened. */
  _slim?: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export type YtTier = 'A' | 'B' | 'C' | '';
export type YtVerdict =
  | 'podcast'
  | 'podcast_mixed'
  | 'webinar_series'
  | 'long_form'
  | 'other'
  | 'shorts_only'
  | 'no_videos'
  | 'unresolved';

export interface YtClassificationResult {
  channelId: string;
  tier: YtTier;
  verdict: YtVerdict;
  score: number;
  reasons: string;
  medianMinutes: number;
  pct20MinPlus: number;
  pct40MinPlus: number;
  uploadRhythm: string;
  daysSinceLastUpload: number;
  uploadsLast30d: number;
  subscribers: number;
  videoCount?: number;
  totalVideos?: number;
  longVideoCount?: number;
  shortVideoCount?: number;
  longCount?: number;
  shortCount?: number;
  country?: string;
  sampleTitles?: string;
  classifiedAt?: string;
}

export interface ChangeRequest {
  id: string;
  agency_id: string;
  guest_id: string | null;
  author_id: string;
  action_type: ActionType;
  proposed_data: Partial<Guest>;
  diff_summary: Record<string, { from: unknown; to: unknown }>;
  status: RequestStatus;
  rejection_reason?: string | null;
  reviewed_by?: string | null;
  created_at: string;
  updated_at: string;
  profiles?: { full_name: string };
}
