import { notFound, redirect } from "next/navigation";
import { WorkspaceShell, type WorkspaceNavItem } from "@/components/workspace/workspace-shell";
import { requireMembership } from "@/lib/auth/session";
import type { RoleSlug } from "@/types/auth";
import { FeedbackWidget } from "@/components/workspace/feedback-widget";

const personaConfig: Record<string, { role: RoleSlug; label: string; color: string }> = {
  kamaina: { role: "KAMAINA", label: "Kama'aina Panel", color: "#ff6666" },
  military: { role: "MILITARY", label: "Military Panel", color: "#6e9ef3" },
  investor: { role: "INVESTOR", label: "Investor Panel", color: "#333365" },
};

export default async function CitizenLayout({ children, params }: { children: React.ReactNode; params: Promise<{ persona: string }> }) {
  const { persona } = await params;
  const config = personaConfig[persona];
  if (!config) notFound();
  const user = await requireMembership([config.role]);
  if (user.user_onboard_profile_status !== 1) redirect("/onboarding");
  const root = `/${persona}`;
  const items: WorkspaceNavItem[] = [
    { label: "Dashboard", href: root, icon: "dashboard" },
    { label: "Saved Property", href: `${root}/favorites`, icon: "heart" },
    { label: "Property", href: `${root}/search`, icon: "search" },
    { label: "Media Library", href: `${root}/videos`, icon: "video" },
    { label: "Agent Listing", href: `${root}/agents`, icon: "users" },
  ];
  return <><WorkspaceShell user={user} color={config.color} label={config.label} items={items} settingsHref={`${root}/settings`} notificationsHref={`${root}/notifications`}>{children}</WorkspaceShell><FeedbackWidget /></>;
}
