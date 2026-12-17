import {
  normalizeSubscriptionTab,
  SubscriptionPage,
} from "@/components/workspace/subscription-page";

export default async function AdvertiserSubscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const query = await searchParams;
  return (
    <SubscriptionPage
      basePath="/advertisers/subscription"
      activeTab={normalizeSubscriptionTab(query.tab)}
    />
  );
}
