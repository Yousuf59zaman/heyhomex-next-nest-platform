import { PropertyDetail } from "@/components/properties/property-detail";
import { serverApi } from "@/lib/api/server";
import type { PropertyItem } from "@/types/property";

export default async function PropertyDetailPage({
  params,
}: {
  params: Promise<{ persona: string; slug: string }>;
}) {
  const { persona, slug } = await params;
  const response = await serverApi<{ status: boolean; data: PropertyItem }>(
    `/api/v1/property/${slug}`,
  );
  return (
    <PropertyDetail
      property={response.data}
      basePath={`/${persona}`}
      agentsHref={`/${persona}/agent/${response.data.agent.id}`}
      reportHref={`/${persona}/analyze?property_id=${encodeURIComponent(response.data.id)}`}
    />
  );
}
