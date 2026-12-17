import {
  WorkspaceShell,
  type WorkspaceNavItem,
} from "@/components/workspace/workspace-shell";
import { requireRole } from "@/lib/auth/session";
import { FeedbackWidget } from "@/components/workspace/feedback-widget";

const items: WorkspaceNavItem[] = [
  { label: "Dashboard", href: "/agent", icon: "dashboard" },
  { label: "Leads", href: "/agent/leads", icon: "users" },
  { label: "Calendar", href: "/agent/calendar", icon: "calendar" },
  { label: "Listings", href: "/agent/listings", icon: "building" },
];

export default async function AgentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole(["AGENT"]);
  return (
    <>
      <WorkspaceShell
        user={user}
        color="#2c3e50"
        label="Agent Panel"
        items={items}
        settingsHref="/agent/settings"
        notificationsHref="/agent/notifications"
      >
        {children}
      </WorkspaceShell>
      <FeedbackWidget />
    </>
  );
}
