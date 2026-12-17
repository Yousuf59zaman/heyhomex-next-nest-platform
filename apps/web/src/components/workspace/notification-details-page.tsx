import { NotificationDetailsView } from "./notification-details-view";
import { serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type { NotificationItem } from "@/types/workspace";

export async function NotificationDetailsPage({
  id,
  backHref,
}: {
  id: string;
  backHref: string;
}) {
  const token = await getSessionToken();
  const response = await serverApi<{
    status: boolean;
    data: NotificationItem;
  }>(
    `/api/v1/leads/notifications/${encodeURIComponent(id)}`,
    {},
    token ?? undefined,
  );
  return (
    <NotificationDetailsView initial={response.data} backHref={backHref} />
  );
}
