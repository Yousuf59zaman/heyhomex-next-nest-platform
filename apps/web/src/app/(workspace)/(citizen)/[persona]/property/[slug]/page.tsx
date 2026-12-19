import { notFound } from "next/navigation";
import { PropertyDetail } from "@/components/properties/property-detail";
import { ApiResponseError, serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type { PropertyItem } from "@/types/property";

export default async function PropertyDetailPage({
  params,
}: {
  params: Promise<{ persona: string; slug: string }>;
}) {
  const [{ persona, slug }, token] = await Promise.all([
    params,
    getSessionToken(),
  ]);
  const response = await serverApi<{ status: boolean; data: PropertyItem }>(
    token ? `/api/v1/member-properties/${slug}` : `/api/v1/property/${slug}`,
    {},
    token ?? undefined,
  ).catch((error: unknown) => {
    if (error instanceof ApiResponseError && error.status === 404) notFound();
    throw error;
  });
  return (
    <PropertyDetail
      property={response.data}
      basePath={`/${persona}`}
      agentsHref={`/${persona}/agent/${response.data.agent.id}`}
      reportHref={`/${persona}/analyze?property_id=${encodeURIComponent(response.data.id)}`}
    />
  );
}
