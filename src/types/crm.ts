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
  pipeline_type?: 'lead' | 'yt_sorting' | string;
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
  assigned_to?: string | null;
  assigned_name?: string | null;
  pipeline_type?: 'lead' | 'yt_sorting' | string;
  potential?: 'unmapped' | 'good' | 'special_case' | 'bad' | string;
  raw_data?: Record<string, string>;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface DuplicateMatchItem {
  lead: Partial<Guest>;
  matchedWith?: {
    id: string;
    name: string;
    company: string;
    set_name?: string | null;
    pipeline_type?: string;
  };
  matchedReason?: string;
}

export interface DuplicateModalData {
  duplicates: DuplicateMatchItem[];
  totalParsed: number;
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
