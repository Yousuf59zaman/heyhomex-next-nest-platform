import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { serverApi } from "@/lib/api/server";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/auth/constants";
import { dashboardPathForUser } from "@/lib/auth/routes";
import { getSessionToken } from "@/lib/auth/session";
import { roleSlugs, type TokenResponse } from "@/types/auth";

const switchRoleSchema = z.object({ role: z.enum(roleSlugs) });

export async function POST(request: Request) {
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json(
      { status: false, message: "Unauthenticated" },
      { status: 401 },
    );
  }
  const parsed = switchRoleSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { status: false, message: "Select an assigned role" },
      { status: 422 },
    );
  }
  const response = await serverApi<TokenResponse>(
    "/api/auth/switch-role",
    { method: "POST", body: JSON.stringify(parsed.data) },
    token,
  );
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, response.data.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return NextResponse.json({
    status: true,
    data: {
      user: response.data.user,
      redirect: dashboardPathForUser(response.data.user),
    },
  });
}
