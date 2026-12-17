import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiResponseError, serverApi } from "@/lib/api/server";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "@/lib/auth/constants";
import { dashboardPathForUser } from "@/lib/auth/routes";
import { roleSlugs, type TokenResponse } from "@/types/auth";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(roleSlugs).optional(),
});

export async function POST(request: Request) {
  const parsed = loginSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { status: false, message: "Enter a valid email and password." },
      { status: 422 },
    );
  }
  try {
    const response = await serverApi<TokenResponse>("/api/auth/login", {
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
        redirect: dashboardPathForUser(response.data.user),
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
            : (payload.message ?? "Sign in failed."),
        },
        { status: error.status },
      );
    }
    throw error;
  }
}
