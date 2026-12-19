import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PropertyDetail } from "@/components/properties/property-detail";
import { ApiResponseError, serverApi } from "@/lib/api/server";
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
  ).catch((error: unknown) => {
    if (error instanceof ApiResponseError && error.status === 404) notFound();
    throw error;
  });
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
