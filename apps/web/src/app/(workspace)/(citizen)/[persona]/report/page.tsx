import { notFound, redirect } from "next/navigation";
import {
  LifestyleReportState,
  PropertyComparisonReport,
} from "@/components/workspace/property-comparison-report";
import { PremiumAccessPrompt } from "@/components/workspace/premium-access-prompt";
import { ApiResponseError, serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type { LifestyleReportResponse } from "@/types/property";

export default async function LifestyleReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ persona: string }>;
  searchParams: Promise<{ property_id?: string | string[] }>;
}) {
  const [{ persona }, query, token] = await Promise.all([
    params,
    searchParams,
    getSessionToken(),
  ]);
  if (!token) redirect("/");
  const propertyId = Array.isArray(query.property_id)
    ? query.property_id[0]
    : query.property_id;
  if (!propertyId) {
    return (
      <LifestyleReportState
        title="Choose a property"
        message="Open a published property and select Generate lifestyle fit report to create a personalized comparison."
        href={`/${persona}/search`}
        action="Browse properties"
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
      if (error.status === 403) return <PremiumAccessPrompt persona={persona} />;
      if (error.status === 429) {
        return (
          <LifestyleReportState
            title="Daily limit reached"
            message={apiMessage(error.payload, "Your fresh-report allowance has been used for today. Saved reports from today remain available when reopened.")}
            href={`/${persona}/search`}
            action="Back to property search"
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
      role={persona}
      backHref={`/${persona}/search`}
      propertyBasePath={`/${persona}`}
    />
  );
}

function apiMessage(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== "object" || !("message" in payload))
    return fallback;
  const message = (payload as { message?: unknown }).message;
  if (Array.isArray(message)) return message.filter((item): item is string => typeof item === "string").join(" ") || fallback;
  return typeof message === "string" ? message : fallback;
}
