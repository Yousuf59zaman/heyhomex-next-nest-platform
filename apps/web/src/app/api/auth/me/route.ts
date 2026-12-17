import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";

export async function GET() {
  const user = await getSession();
  if (!user) {
    return NextResponse.json(
      { status: false, message: "Unauthenticated" },
      { status: 401 },
    );
  }
  return NextResponse.json({ status: true, data: user });
}
