import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiResponseError, serverApi } from "@/lib/api/server";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "@/lib/auth/constants";
import { dashboardPathForUser } from "@/lib/auth/routes";
import type { TokenResponse } from "@/types/auth";

const schema = z.object({
  registration_token: z.string().min(1),
  first_name: z.string().trim().min(1).max(80),
  last_name: z.string().trim().min(1).max(80),
  password: z
    .string()
    .min(8)
    .max(128)
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/),
  role: z.enum(["KAMAINA", "MILITARY", "INVESTOR"]),
  profession: z.string().trim().max(120).optional(),
  country_code: z.string().trim().max(8).optional(),
  phone: z.string().trim().max(30).optional(),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      {
        status: false,
        message:
          "Complete every field and use a password with uppercase, lowercase, number, and special characters.",
      },
      { status: 422 },
    );
  }
  try {
    const response = await serverApi<TokenResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(parsed.data),
    });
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
        requires_onboarding:
          response.data.user.user_onboard_profile_status !== 1,
        redirect:
          response.data.user.user_onboard_profile_status === 1
            ? dashboardPathForUser(response.data.user)
            : "/onboarding",
      },
    });
  } catch (error) {
    if (error instanceof ApiResponseError) {
      const payload = error.payload as { message?: string | string[] };
      return NextResponse.json(
        {
          status: false,
          message: Array.isArray(payload.message)
            ? payload.message.join(" ")
            : (payload.message ?? "Registration failed."),
        },
        { status: error.status },
      );
    }
    throw error;
  }
}
