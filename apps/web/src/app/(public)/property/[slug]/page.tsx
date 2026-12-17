import type { Metadata } from "next";
import { PropertyDetail } from "@/components/properties/property-detail";
import { serverApi } from "@/lib/api/server";
import type { PropertyItem } from "@/types/property";

export const metadata: Metadata = { title: "Property Details" };

export default async function PublicPropertyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const response = await serverApi<{ status: boolean; data: PropertyItem }>(
    `/api/v1/property/${slug}`,
  );
  return (
    <PropertyDetail
      property={response.data}
      basePath=""
      backHref="/search"
      agentsHref="/"
      allowFavorite={false}
    />
  );
}
