import { notFound } from "next/navigation";
import { AgentDetails } from "@/components/agents/agent-details";
import { ApiResponseError, serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type { ListResponse, PropertyItem } from "@/types/property";
import type { AgentDetailResponse, SubscriptionItem } from "@/types/workspace";

const firstValue = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export default async function AgentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ persona: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ persona, id }, query, token] = await Promise.all([
    params,
    searchParams,
    getSessionToken(),
  ]);

  const [agentResponse, propertiesResponse, activeSubscription] =
    await Promise.all([
      serverApi<AgentDetailResponse>(
        `/api/v1/user/${id}`,
        {},
        token ?? undefined,
      ),
      serverApi<ListResponse<PropertyItem>>(
        `/api/v1/agent/${id}/properties?page=1&length=30`,
        {},
        token ?? undefined,
      ),
      serverApi<{ status: boolean; data: SubscriptionItem | null }>(
        "/api/v1/subscriptions/active",
        {},
        token ?? undefined,
      ),
    ]).catch((error: unknown) => {
      if (error instanceof ApiResponseError && error.status === 404) notFound();
      throw error;
    });

  const backQuery = new URLSearchParams();
  const tab = firstValue(query.tab) === "homex" ? "homex" : "mls";
  backQuery.set("tab", tab);
  const search = firstValue(query.q)?.trim();
  if (search) backQuery.set("q", search);
  const page = Number(firstValue(query.page));
  if (Number.isSafeInteger(page) && page > 1) {
    backQuery.set("page", String(page));
  }

  return (
    <AgentDetails
      agent={agentResponse.data}
      properties={propertiesResponse.data.data}
      persona={persona}
      backHref={`/${persona}/agents?${backQuery}`}
      hasActiveSubscription={Boolean(activeSubscription.data)}
    />
  );
}
