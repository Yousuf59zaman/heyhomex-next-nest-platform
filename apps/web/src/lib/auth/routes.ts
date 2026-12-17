import type { RoleSlug, SessionUser } from "@/types/auth";

const dashboardPaths: Record<RoleSlug, string> = {
  ADMIN: "/admin-panel/user-analytics",
  CMS_MANAGER: "/admin-panel/user-analytics",
  KAMAINA: "/kamaina",
  MILITARY: "/military",
  INVESTOR: "/investor",
  AGENT: "/agent",
  ADVERTISER: "/advertisers",
};

export const dashboardPathForRole = (role: RoleSlug) => dashboardPaths[role];

export const dashboardPathForUser = (user: SessionUser) =>
  dashboardPathForRole(user.current_user_type.id);
