import {
  WorkspaceShell,
  type WorkspaceNavItem,
} from "@/components/workspace/workspace-shell";
import { requireRole } from "@/lib/auth/session";
import { FeedbackWidget } from "@/components/workspace/feedback-widget";

const items: WorkspaceNavItem[] = [
  { label: "Dashboard", href: "/advertisers", icon: "dashboard" },
  { label: "Campaigns", href: "/advertisers/advertisements", icon: "megaphone" },
];

export default async function AdvertiserLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(["ADVERTISER"]);
  return <><WorkspaceShell user={user} color="#18222c" label="Advertiser Panel" items={items} settingsHref="/advertisers/settings" notificationsHref="/advertisers/notifications">{children}</WorkspaceShell><FeedbackWidget /></>;
}
