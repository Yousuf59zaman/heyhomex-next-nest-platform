import type { Metadata } from "next";
import { NotificationDetailsPage } from "@/components/workspace/notification-details-page";

export const metadata: Metadata = { title: "Notification Details - Admin" };

export default async function AdminNotificationDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <NotificationDetailsPage id={id} backHref="/admin-panel/notifications" />
  );
}
