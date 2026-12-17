import { redirect } from "next/navigation";
import { CitizenOnboarding } from "@/components/auth/citizen-onboarding";
import { dashboardPathForUser } from "@/lib/auth/routes";
import { requireSession } from "@/lib/auth/session";

const citizenRoles = ["KAMAINA", "MILITARY", "INVESTOR"] as const;

export default async function OnboardingPage() {
  const user = await requireSession();
  if (!citizenRoles.includes(user.current_user_type.id as (typeof citizenRoles)[number])) {
    redirect(dashboardPathForUser(user));
  }
  if (user.user_onboard_profile_status === 1) {
    redirect(dashboardPathForUser(user));
  }
  return <CitizenOnboarding user={user} />;
}
