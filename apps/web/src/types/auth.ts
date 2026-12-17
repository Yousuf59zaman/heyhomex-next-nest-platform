export const roleSlugs = [
  "ADMIN",
  "CMS_MANAGER",
  "KAMAINA",
  "MILITARY",
  "INVESTOR",
  "AGENT",
  "ADVERTISER",
] as const;

export type RoleSlug = (typeof roleSlugs)[number];

export interface SourceRole {
  id: RoleSlug;
  slug: string;
  name: string;
}

export interface SessionUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  name: string;
  phone: string | null;
  created_at: string;
  profile_pic: string | null;
  profession: string | null;
  user_onboard_profile_status: number;
  current_user_type: SourceRole;
  user_type: SourceRole[];
}

export interface SessionResponse {
  status: boolean;
  data: SessionUser;
}

export interface TokenResponse {
  status: boolean;
  data: { token: string; user: SessionUser };
}
