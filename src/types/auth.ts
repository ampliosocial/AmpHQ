export type UserRole = 'super_admin' | 'agency_owner' | 'manager' | 'editor' | 'client';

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

export interface AuthState {
  user: {
    id: string;
    email: string;
  } | null;
  profile: Profile | null;
  agency: Agency | null;
}
