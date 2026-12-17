import { NotificationsPage } from "@/components/workspace/notifications-page";

export default async function CitizenNotificationsPage({
  params,
}: {
  params: Promise<{ persona: string }>;
}) {
  const { persona } = await params;
  return <NotificationsPage basePath={`/${persona}`} />;
}
