import { notFound } from "next/navigation";
import { CitizenDashboard } from "@/components/workspace/citizen-dashboard";
import { requireMembership } from "@/lib/auth/session";
import type { RoleSlug } from "@/types/auth";

const roles: Record<string, RoleSlug> = { kamaina: "KAMAINA", military: "MILITARY", investor: "INVESTOR" };

export default async function CitizenDashboardPage({ params }: { params: Promise<{ persona: string }> }) {
  const { persona } = await params;
  const role = roles[persona];
  if (!role || !["kamaina", "military", "investor"].includes(persona)) notFound();
  const user = await requireMembership([role]);
  return <CitizenDashboard user={user} persona={persona as "kamaina" | "military" | "investor"} />;
}
