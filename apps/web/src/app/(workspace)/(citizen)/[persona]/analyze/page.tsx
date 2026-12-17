import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LifestyleAnalyzer } from "@/components/workspace/lifestyle-analyzer";
import { PremiumAccessPrompt } from "@/components/workspace/premium-access-prompt";
import { serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type { SubscriptionItem } from "@/types/workspace";

const personaTitles: Record<string, string> = {
  kamaina: "Kamaina",
  military: "Military",
  investor: "Investor",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ persona: string }>;
}): Promise<Metadata> {
  const { persona } = await params;
  return { title: `Analyzing - ${personaTitles[persona] ?? "Citizen"}` };
}

export default async function AnalyzePage({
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

  const response = await serverApi<{
    status: boolean;
    data: SubscriptionItem | null;
  }>("/api/v1/subscriptions/active", {}, token);
  const status = response.data?.status.toUpperCase();
  const hasActiveSubscription =
    Boolean(response.data?.id) &&
    (status === "ACTIVE" || status === "TRIALING");
  const propertyId = Array.isArray(query.property_id)
    ? query.property_id[0]
    : query.property_id;

  return hasActiveSubscription ? (
    <LifestyleAnalyzer persona={persona} propertyId={propertyId} />
  ) : (
    <PremiumAccessPrompt persona={persona} />
  );
}
