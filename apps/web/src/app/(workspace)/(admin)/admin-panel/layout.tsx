import {
  WorkspaceShell,
  type WorkspaceNavItem,
} from "@/components/workspace/workspace-shell";
import { requireRole } from "@/lib/auth/session";

const items: WorkspaceNavItem[] = [
  {
    label: "User analytics",
    href: "/admin-panel/user-analytics",
    icon: "analytics",
  },
  { label: "Users", href: "/admin-panel/users", icon: "users" },
  { label: "Registrations", href: "/admin-panel/registrations", icon: "users" },
  {
    label: "Agent & Advertiser",
    href: "/admin-panel/agent-advertiser",
    icon: "users",
  },
  { label: "Roles", href: "/admin-panel/role", icon: "settings" },
  {
    label: "CMS auth clients",
    href: "/admin-panel/cms-auth-client",
    icon: "users",
  },
  { label: "Compliances", href: "/admin-panel/compliance", icon: "file" },
  { label: "Properties", href: "/admin-panel/properties", icon: "building" },
  { label: "Packages", href: "/admin-panel/packages", icon: "file" },
  { label: "Products", href: "/admin-panel/products", icon: "file" },
  { label: "Plans", href: "/admin-panel/plans", icon: "file" },
  {
    label: "Subscriptions",
    href: "/admin-panel/subscriptions",
    icon: "analytics",
  },
  { label: "Payments", href: "/admin-panel/payments", icon: "analytics" },
  {
    label: "Payment gateways",
    href: "/admin-panel/payment-gateways",
    icon: "settings",
  },
  { label: "Languages", href: "/admin-panel/languages", icon: "file" },
  { label: "Countries", href: "/admin-panel/country", icon: "file" },
  { label: "Currencies", href: "/admin-panel/currencies", icon: "file" },
  {
    label: "Customer reviews",
    href: "/admin-panel/customer-reviews",
    icon: "file",
  },
  {
    label: "Lead statuses",
    href: "/admin-panel/lead-statuses",
    icon: "analytics",
  },
  {
    label: "Question groups",
    href: "/admin-panel/question-groups",
    icon: "file",
  },
  {
    label: "Questions",
    href: "/admin-panel/questions",
    icon: "file",
  },
  {
    label: "Panel questions",
    href: "/admin-panel/panel-questions",
    icon: "file",
  },
  {
    label: "Video categories",
    href: "/admin-panel/categories",
    icon: "file",
  },
  { label: "Videos", href: "/admin-panel/videos", icon: "video" },
  { label: "Metas", href: "/admin-panel/metas", icon: "file" },
  { label: "Subscribers", href: "/admin-panel/subscribes", icon: "users" },
  { label: "Feedback", href: "/admin-panel/feedback", icon: "file" },
  { label: "Features", href: "/admin-panel/features", icon: "file" },
  {
    label: "Social links",
    href: "/admin-panel/social-links",
    icon: "file",
  },
  {
    label: "Trusted brands",
    href: "/admin-panel/trusted-brands",
    icon: "building",
  },
  { label: "Partners", href: "/admin-panel/partners", icon: "users" },
  {
    label: "Release notes",
    href: "/admin-panel/release-notes",
    icon: "file",
  },
  {
    label: "Email templates",
    href: "/admin-panel/email-templates",
    icon: "file",
  },
  {
    label: "SMS templates",
    href: "/admin-panel/sms-templates",
    icon: "file",
  },
  { label: "Genders", href: "/admin-panel/genders", icon: "file" },
  { label: "Tags", href: "/admin-panel/tags", icon: "file" },
  { label: "Years", href: "/admin-panel/years", icon: "file" },
  { label: "Professions", href: "/admin-panel/professions", icon: "file" },
  { label: "Events", href: "/admin-panel/event", icon: "file" },
  { label: "News", href: "/admin-panel/news", icon: "file" },
  { label: "Portfolios", href: "/admin-panel/portfolios", icon: "building" },
  { label: "Tutorials", href: "/admin-panel/tutorial", icon: "video" },
  {
    label: "Event categories",
    href: "/admin-panel/event-categories",
    icon: "file",
  },
  {
    label: "News categories",
    href: "/admin-panel/news-categories",
    icon: "file",
  },
  {
    label: "Portfolio categories",
    href: "/admin-panel/portfolio-categories",
    icon: "file",
  },
  {
    label: "Tutorial categories",
    href: "/admin-panel/tutorial-categories",
    icon: "file",
  },
  { label: "FAQ", href: "/admin-panel/faq", icon: "file" },
  {
    label: "FAQ categories",
    href: "/admin-panel/faq-categories",
    icon: "settings",
  },
  {
    label: "Advertisements",
    href: "/admin-panel/advertisements",
    icon: "megaphone",
  },
  {
    label: "Ad placements",
    href: "/admin-panel/ads-places",
    icon: "megaphone",
  },
  {
    label: "Ad settings",
    href: "/admin-panel/ads-settings",
    icon: "settings",
  },
  {
    label: "Frontend menu positions",
    href: "/admin-panel/frontend-menu-position",
    icon: "settings",
  },
  {
    label: "Admin menu setup",
    href: "/admin-panel/menu-setup",
    icon: "settings",
  },
  {
    label: "Frontend menu setup",
    href: "/admin-panel/frontend-menu-setup",
    icon: "settings",
  },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole(["ADMIN", "CMS_MANAGER"]);
  return (
    <WorkspaceShell
      user={user}
      color="#1d1f23"
      label="Admin Panel"
      items={items}
      settingsHref="/admin-panel/settings"
      notificationsHref="/admin-panel/notifications"
    >
      {children}
    </WorkspaceShell>
  );
}
