import Link from "next/link";
import { AgentDetails } from "@/components/agents/agent-details";
import { serverApi } from "@/lib/api/server";
import { getSessionToken, requireSession } from "@/lib/auth/session";
import type { ListResponse, PropertyItem } from "@/types/property";
import type { AgentDetailResponse } from "@/types/workspace";

const personas = [
  {
    slug: "kamaina",
    label: "Kama'aina",
    description: "See how local residents view your public agent profile.",
  },
  {
    slug: "investor",
    label: "Investor",
    description: "Preview the investor portal version of your agent details.",
  },
  {
    slug: "military",
    label: "Military",
    description: "Review the relocation portal with the same live data.",
  },
] as const;

export default async function AgentProfilePreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ persona?: string | string[] }>;
}) {
  const [user, token, query] = await Promise.all([
    requireSession(),
    getSessionToken(),
    searchParams,
  ]);
  const requestedPersona = Array.isArray(query.persona)
    ? query.persona[0]
    : query.persona;
  const persona = personas.some((item) => item.slug === requestedPersona)
    ? (requestedPersona as (typeof personas)[number]["slug"])
    : "kamaina";

  const [agentResponse, propertiesResponse] = await Promise.all([
    serverApi<AgentDetailResponse>(
      `/api/v1/user/${user.id}`,
      {},
      token ?? undefined,
    ),
    serverApi<ListResponse<PropertyItem>>(
      `/api/v1/agent/${user.id}/properties?page=1&length=30`,
      {},
      token ?? undefined,
    ),
  ]);

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-[#dfe5e9] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl">
            <p className="section-eyebrow">Public profile preview</p>
            <h1 className="mt-2 text-2xl font-bold">
              Agent details inside each citizen portal
            </h1>
            <p className="mt-2 text-sm leading-6 text-[#667481]">
              This preview uses the same live agent API, media, listings, and
              citizen-facing UI as the public workspaces. Contact actions are
              disabled while previewing your own profile.
            </p>
          </div>
          <Link
            href="/agent/subscription?tab=profile"
            className="shrink-0 rounded-xl border border-[#cfd8df] px-4 py-2.5 text-center text-sm font-bold text-[#31485a] hover:bg-[#f2f5f7]"
          >
            Back to profile settings
          </Link>
        </div>
        <nav
          className="mt-5 grid gap-3 md:grid-cols-3"
          aria-label="Preview persona"
        >
          {personas.map((item) => {
            const active = item.slug === persona;
            return (
              <Link
                key={item.slug}
                href={`/agent/profile-preview?persona=${item.slug}`}
                aria-current={active ? "page" : undefined}
                className={`rounded-2xl border p-4 transition ${
                  active
                    ? "border-[#18222c] bg-[#18222c] text-white"
                    : "border-[#dfe5e9] bg-white text-[#18222c] hover:border-[#9eabb5] hover:bg-[#f7f9fa]"
                }`}
              >
                <span className="block font-bold">{item.label}</span>
                <span
                  className={`mt-1 block text-sm leading-5 ${active ? "text-white/65" : "text-[#75818d]"}`}
                >
                  {item.description}
                </span>
              </Link>
            );
          })}
        </nav>
      </section>

      <AgentDetails
        agent={agentResponse.data}
        properties={propertiesResponse.data.data}
        persona={persona}
        backHref="/agent/subscription?tab=profile"
        backLabel="Back to profile settings"
        hasActiveSubscription={false}
        previewMode
      />
    </div>
  );
}
