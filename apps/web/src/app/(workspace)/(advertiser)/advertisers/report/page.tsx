import { notFound, redirect } from "next/navigation";
import {
  LifestyleReportState,
  PropertyComparisonReport,
} from "@/components/workspace/property-comparison-report";
import { ApiResponseError, serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type { LifestyleReportResponse } from "@/types/property";

export default async function AdvertiserLifestyleReportPage({
  searchParams,
}: {
  searchParams: Promise<{ property_id?: string | string[] }>;
}) {
  const [query, token] = await Promise.all([searchParams, getSessionToken()]);
  if (!token) redirect("/");
  const propertyId = Array.isArray(query.property_id)
    ? query.property_id[0]
    : query.property_id;
  if (!propertyId) {
    return (
      <LifestyleReportState
        title="Choose a property for this report"
        message="The advertiser report needs a published property context. Select a listing before generating the audience-ready summary."
        href="/advertisers/advertisements"
        action="Back to campaigns"
      />
    );
  }

  let response: LifestyleReportResponse;
  try {
    response = await serverApi<LifestyleReportResponse>(
      `/api/v1/lifestyle-report?property_id=${encodeURIComponent(propertyId)}`,
      {},
      token,
    );
  } catch (error) {
    if (error instanceof ApiResponseError) {
      if (error.status === 404) notFound();
      if (error.status === 429) {
        return (
          <LifestyleReportState
            title="Daily limit reached"
            message="This advertiser workspace has used today's fresh-report allowance. Reopening a report already generated today does not use another slot."
            href="/advertisers/advertisements"
            action="Back to campaigns"
          />
        );
      }
    }
    throw error;
  }
  return (
    <PropertyComparisonReport
      report={response.data}
      meta={response.meta}
      role="advertiser"
      backHref="/advertisers/advertisements"
    />
  );
}
