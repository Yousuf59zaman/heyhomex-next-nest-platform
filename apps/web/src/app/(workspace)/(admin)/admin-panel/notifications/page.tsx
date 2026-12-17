import type { Metadata } from "next";
import { NotificationsPage } from "@/components/workspace/notifications-page";

export const metadata: Metadata = { title: "Notifications - Admin Panel" };

export default function AdminNotificationsPage() {
  return <NotificationsPage basePath="/admin-panel" />;
}
