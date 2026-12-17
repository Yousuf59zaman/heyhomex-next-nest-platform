import type { Metadata } from "next";
import { NotificationDetailsPage } from "@/components/workspace/notification-details-page";

export const metadata: Metadata = { title: "Notification Details" };

export default async function CitizenNotificationDetails({
  params,
}: {
  params: Promise<{ persona: string; id: string }>;
}) {
  const { persona, id } = await params;
  return (
    <NotificationDetailsPage id={id} backHref={`/${persona}/notifications`} />
  );
}
