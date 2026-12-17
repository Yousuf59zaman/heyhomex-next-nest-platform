import type { Metadata } from "next";
import { GoogleCalendarCallback } from "@/components/workspace/google-calendar-callback";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Calendar Sync - Agent Panel",
};

export default async function CalendarCallbackPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole(["AGENT"]);
  const params = await searchParams;
  const single = (value: string | string[] | undefined) =>
    Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
  return (
    <GoogleCalendarCallback
      code={single(params.code)}
      state={single(params.state)}
      providerError={single(params.error)}
    />
  );
}
