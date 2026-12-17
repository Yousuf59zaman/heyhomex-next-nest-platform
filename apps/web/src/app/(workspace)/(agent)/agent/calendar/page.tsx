import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { AgentCalendarManager } from "@/components/workspace/agent-calendar-manager";
import { serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type { LeadListResponse } from "@/types/workspace";

export default async function AgentCalendarPage() {
  const token = await getSessionToken();
  const [subscription, response] = await Promise.all([
    serverApi<{ status: boolean; data: unknown | null }>(
      "/api/v1/subscriptions/active",
      {},
      token ?? undefined,
    ),
    serverApi<LeadListResponse>(
      "/api/agent/v1/leads/list?page=1&length=100&type=2",
      {},
      token ?? undefined,
    ),
  ]);

  if (!subscription.data) {
    return (
      <div className="space-y-6">
        <div>
          <p className="section-eyebrow">Appointments</p>
          <h2 className="mt-1 text-3xl font-bold">Calendar</h2>
        </div>
        <section className="flex min-h-96 flex-col items-center justify-center rounded-2xl border border-[#e5e9ec] bg-white p-8 text-center shadow-sm">
          <span className="grid size-14 place-items-center rounded-full bg-[#f4f4f6]">
            <LockKeyhole className="size-7 text-[#9ca3af]" />
          </span>
          <h3 className="mt-4 font-bold">Upcoming Appointments</h3>
          <p className="mt-1 max-w-md text-sm text-[#6b7280]">
            Upgrade to Premium to access your calendar and appointment
            workflows.
          </p>
          <Link
            href="/agent/subscription"
            className="mt-5 rounded-xl bg-[#18222c] px-5 py-2.5 text-sm font-bold text-white"
          >
            Upgrade to Premium
          </Link>
        </section>
      </div>
    );
  }

  return <AgentCalendarManager initialLeads={response.data.data} />;
}
