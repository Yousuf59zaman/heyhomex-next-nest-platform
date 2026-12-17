import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ApiResponseError, serverApi } from "@/lib/api/server";
import { SESSION_COOKIE } from "./constants";
import { dashboardPathForUser } from "./routes";
import type { RoleSlug, SessionResponse, SessionUser } from "@/types/auth";

export const getSessionToken = async () => {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE)?.value ?? null;
};

export const getSession = async (): Promise<SessionUser | null> => {
  const token = await getSessionToken();
  if (!token) return null;
  try {
    const response = await serverApi<SessionResponse>("/api/auth/me", {}, token);
    return response.data;
  } catch (error) {
    if (error instanceof ApiResponseError && error.status === 401) return null;
    throw error;
  }
};

export const requireSession = async () => {
  const user = await getSession();
  if (!user) redirect("/");
  return user;
};

export const requireRole = async (allowedRoles: RoleSlug[]) => {
  const user = await requireSession();
  if (!allowedRoles.includes(user.current_user_type.id)) {
    redirect(dashboardPathForUser(user));
  }
  return user;
};

export const requireMembership = async (allowedRoles: RoleSlug[]) => {
  const user = await requireSession();
  const memberships = user.user_type.map(({ id }) => id);
  if (!allowedRoles.some((role) => memberships.includes(role))) {
    redirect(dashboardPathForUser(user));
  }
  return user;
};
