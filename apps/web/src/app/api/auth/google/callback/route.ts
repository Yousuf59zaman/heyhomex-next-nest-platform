import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ApiResponseError, serverApi } from "@/lib/api/server";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "@/lib/auth/constants";
import { dashboardPathForUser } from "@/lib/auth/routes";
import type { TokenResponse } from "@/types/auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const providerError = url.searchParams.get("error");
  if (providerError || !code || !state) {
    return NextResponse.redirect(
      new URL(`/?auth_error=${encodeURIComponent(providerError || "Google sign-in was canceled")}`, request.url),
    );
  }
  try {
    const response = await serverApi<TokenResponse>("/api/auth/google/callback", {
      method: "POST",
      body: JSON.stringify({ code, state }),
    });
    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE, response.data.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    return NextResponse.redirect(
      new URL(
        response.data.user.user_onboard_profile_status === 1
          ? dashboardPathForUser(response.data.user)
          : "/onboarding",
        request.url,
      ),
    );
  } catch (error) {
    const message =
      error instanceof ApiResponseError
        ? ((error.payload as { message?: string }).message ??
          "Google sign-in failed")
        : "Google sign-in failed";
    return NextResponse.redirect(
      new URL(`/?auth_error=${encodeURIComponent(message)}`, request.url),
    );
  }
}
