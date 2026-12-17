import { NotificationList } from "./notification-list";
import { serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type { NotificationListResponse } from "@/types/workspace";

export async function NotificationsPage({ basePath }: { basePath: string }) {
  const token = await getSessionToken();
  const response = await serverApi<NotificationListResponse>(
    "/api/v1/leads/notifications?page=1&length=50",
    {},
    token ?? undefined,
  );
  return <NotificationList initial={response.data.data} basePath={basePath} />;
}
