import type { Metadata } from "next";
import { SettingsPage } from "@/components/workspace/settings-page";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Settings - Admin Panel" };

export default async function AdminSettingsPage() {
  const user = await requireRole(["ADMIN", "CMS_MANAGER"]);
  return <SettingsPage user={user} />;
}
