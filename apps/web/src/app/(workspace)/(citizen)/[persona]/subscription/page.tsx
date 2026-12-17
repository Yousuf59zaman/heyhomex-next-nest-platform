import {
  normalizeSubscriptionTab,
  SubscriptionPage,
} from "@/components/workspace/subscription-page";

export default async function CitizenSubscriptionPage({
  params,
  searchParams,
}: {
  params: Promise<{ persona: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const [{ persona }, query] = await Promise.all([params, searchParams]);
  return (
    <SubscriptionPage
      basePath={`/${persona}/subscription`}
      activeTab={normalizeSubscriptionTab(query.tab)}
      checkoutBasePath={persona === "kamaina" ? "/kamaina/payment" : undefined}
    />
  );
}
