import {
  BadgeCheck,
  CalendarDays,
  ChevronRight,
  CreditCard,
  Mail,
  UserRound,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { dashboardPathForRole } from "@/lib/auth/routes";
import type { RoleSlug, SessionUser } from "@/types/auth";

const accountBasePaths: Partial<Record<RoleSlug, string>> = {
  AGENT: "/agent",
  ADVERTISER: "/advertisers",
  KAMAINA: "/kamaina",
  MILITARY: "/military",
  INVESTOR: "/investor",
};

export function SettingsPage({ user }: { user: SessionUser }) {
  const role = user.current_user_type.id;
  const accountBase = accountBasePaths[role];
  const memberSince = new Date(user.created_at).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="section-eyebrow">Account and access</p>
          <h1 className="mt-1 text-3xl font-bold">Settings</h1>
          <p className="mt-2 text-sm text-[#74818d]">
            Manage your account preferences and settings.
          </p>
        </div>
        <Link
          href={dashboardPathForRole(role)}
          className="text-sm font-bold text-[#566573] hover:text-[#121a22]"
        >
          Back to dashboard
        </Link>
      </div>

      <div className={`grid gap-6 ${accountBase ? "lg:grid-cols-2" : ""}`}>
        <section className="rounded-3xl border border-[#e1e6ea] bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col items-center text-center">
            <div className="grid size-28 place-items-center overflow-hidden rounded-full border-4 border-[#18222c] bg-[#18222c] text-3xl font-bold text-white shadow-lg">
              {user.profile_pic ? (
                <Image
                  src={user.profile_pic}
                  alt={`${user.name} profile`}
                  width={112}
                  height={112}
                  unoptimized
                  className="size-28 object-cover"
                />
              ) : (
                `${user.first_name.charAt(0)}${user.last_name.charAt(0)}`
              )}
            </div>
            <h2 className="mt-4 text-2xl font-bold">{user.name}</h2>
            <p className="mt-1 text-sm font-semibold text-[#536170]">
              {user.current_user_type.name}
            </p>
            <p className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
              <BadgeCheck className="size-3.5" /> Account verified
            </p>
          </div>
          <dl className="mt-7 space-y-4 border-t border-[#edf0f2] pt-6">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eef2f5]">
                <Mail className="size-4" />
              </span>
              <div className="min-w-0">
                <dt className="text-xs text-[#87939d]">Email address</dt>
                <dd className="truncate text-sm font-bold">{user.email}</dd>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eef2f5]">
                <CalendarDays className="size-4" />
              </span>
              <div>
                <dt className="text-xs text-[#87939d]">Member since</dt>
                <dd className="text-sm font-bold">{memberSince}</dd>
              </div>
            </div>
          </dl>
        </section>

        {accountBase ? (
          <section className="grid content-start gap-4">
            <SettingsLink
              href={`${accountBase}/subscription?tab=subscription`}
              title="Subscription"
              description="Manage your subscription plan"
              icon={<CreditCard className="size-6" />}
            />
            <SettingsLink
              href={`${accountBase}/subscription?tab=profile`}
              title="Profile settings"
              description="Update your personal information"
              icon={<UserRound className="size-6" />}
            />
          </section>
        ) : (
          <section className="rounded-3xl border border-[#e1e6ea] bg-white p-6 sm:p-8">
            <h2 className="font-bold">Workspace memberships</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {user.user_type.map((membership) => (
                <div key={membership.id} className="flex items-center gap-3 rounded-2xl border border-[#e1e6ea] p-4">
                  <span className="grid size-9 place-items-center rounded-xl bg-[#eef2f4]">
                    <UserRound className="size-4" />
                  </span>
                  <div>
                    <p className="text-sm font-bold">{membership.name}</p>
                    <p className="text-xs text-[#7d8994]">
                      {membership.id === role ? "Current workspace" : "Available workspace"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function SettingsLink({
  href,
  title,
  description,
  icon,
}: {
  href: string;
  title: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-3xl border border-[#e1e6ea] bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-[#aeb9c1] hover:shadow-md"
    >
      <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#eef2f5] text-[#18222c] transition group-hover:bg-[#18222c] group-hover:text-white">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold">{title}</span>
        <span className="mt-1 block text-sm text-[#74818d]">{description}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-[#8b96a0] transition group-hover:translate-x-1" />
    </Link>
  );
}
