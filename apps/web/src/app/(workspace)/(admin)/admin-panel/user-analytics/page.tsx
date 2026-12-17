import type { Metadata } from "next";
import { AdminAnalyticsDashboard } from "@/components/admin/admin-analytics-dashboard";
import { serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type {
  AdminRecentUsersResponse,
  AdminTrendResponse,
  AdminUserCountsResponse,
} from "@/types/admin";

export const metadata: Metadata = { title: "User Analytics - Admin Panel" };

export default async function UserAnalyticsPage() {
  const token = await getSessionToken();
  const [counts, trend, recent] = await Promise.all([
    serverApi<AdminUserCountsResponse>("/api/admin/users-counts", {}, token ?? undefined),
    serverApi<AdminTrendResponse>("/api/admin/users-daily-new?period=monthly", {}, token ?? undefined),
    serverApi<AdminRecentUsersResponse>("/api/admin/users-recent?limit=12", {}, token ?? undefined),
  ]);
  return <AdminAnalyticsDashboard initialCounts={counts} initialTrend={trend} initialRecent={recent} />;
}
