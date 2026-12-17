import type { Metadata } from "next";
import { NotificationDetailsPage } from "@/components/workspace/notification-details-page";

export const metadata: Metadata = { title: "Notification Details - Agent" };

export default async function AgentNotificationDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <NotificationDetailsPage id={id} backHref="/agent/notifications" />;
}
