import {
  normalizeSubscriptionTab,
  SubscriptionPage,
} from "@/components/workspace/subscription-page";

export default async function AgentSubscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const query = await searchParams;
  return (
    <SubscriptionPage
      basePath="/agent/subscription"
      activeTab={normalizeSubscriptionTab(query.tab)}
      profilePreviewHref="/agent/profile-preview?persona=kamaina"
    />
  );
}
