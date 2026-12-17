"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  ChevronDown,
  CircleUserRound,
  FileText,
  Heart,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Search,
  Settings,
  Users,
  Video,
  X,
} from "lucide-react";
import { useState } from "react";
import type { RoleSlug, SessionUser } from "@/types/auth";

export type WorkspaceIcon =
  | "dashboard"
  | "heart"
  | "search"
  | "video"
  | "users"
  | "calendar"
  | "building"
  | "megaphone"
  | "analytics"
  | "file"
  | "settings";

export interface WorkspaceNavItem {
  label: string;
  href: string;
  icon: WorkspaceIcon;
}

const icons = {
  dashboard: LayoutDashboard,
  heart: Heart,
  search: Search,
  video: Video,
  users: Users,
  calendar: CalendarDays,
  building: Building2,
  megaphone: Megaphone,
  analytics: BarChart3,
  file: FileText,
  settings: Settings,
};

export function WorkspaceShell({
  user,
  color,
  label,
  items,
  settingsHref,
  notificationsHref,
  children,
}: {
  user: SessionUser;
  color: string;
  label: string;
  items: WorkspaceNavItem[];
  settingsHref: string;
  notificationsHref: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const logout = async () => {
    setBusy(true);
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (!response.ok) {
      setBusy(false);
      return;
    }
    window.location.assign("/");
  };

  const switchRole = async (role: RoleSlug) => {
    if (role === user.current_user_type.id) return setRoleOpen(false);
    setBusy(true);
    const response = await fetch("/api/auth/switch-role", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role }),
    });
    const payload = (await response.json()) as {
      data?: { redirect: string };
    };
    if (response.ok && payload.data) {
      window.location.assign(payload.data.redirect);
      return;
    }
    setBusy(false);
  };

  const navigation = (
    <>
      <Link
        href={items[0]?.href ?? "/"}
        className="relative mb-7 grid size-10 shrink-0 place-items-center rounded-xl bg-white/10"
      >
        <Image
          src="/svg/dashboard/home_logo.svg"
          width={34}
          height={34}
          alt="HeyHomex"
        />
      </Link>
      <nav
        className="flex min-h-0 flex-1 flex-col items-center gap-2.5 overflow-y-auto overscroll-contain py-1"
        aria-label={`${label} navigation`}
      >
        {items.map((item) => {
          const Icon = icons[item.icon];
          const active =
            pathname === item.href ||
            (item !== items[0] && pathname.startsWith(`${item.href}/`));
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              aria-label={item.label}
              onClick={() => setMobileOpen(false)}
              className={`grid size-10 shrink-0 place-items-center rounded-xl transition ${active ? "bg-white text-[#121a22] shadow-lg" : "text-white hover:bg-white/15"}`}
            >
              <Icon className="size-5" />
            </Link>
          );
        })}
        <span className="my-1 h-px w-9 shrink-0 bg-white/30" />
        <Link
          href={settingsHref}
          title="Settings"
          aria-label="Settings"
          onClick={() => setMobileOpen(false)}
          className={`grid size-10 shrink-0 place-items-center rounded-xl transition ${pathname.startsWith(settingsHref) ? "bg-white text-[#121a22]" : "text-white hover:bg-white/15"}`}
        >
          <Settings className="size-5" />
        </Link>
      </nav>
    </>
  );

  return (
    <div className="min-h-screen bg-[#faf9f8]">
      {mobileOpen ? (
        <>
          <button
            type="button"
            aria-label="Close navigation backdrop"
            className="fixed inset-0 z-40 bg-black/45 lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
          <button
            type="button"
            aria-label="Close navigation"
            aria-controls="workspace-navigation"
            aria-expanded="true"
            className="fixed left-3 top-3 z-[60] rounded-xl border border-white/20 bg-white p-2 text-[#121a22] shadow-lg lg:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <X className="size-5" />
          </button>
        </>
      ) : null}
      <aside
        id="workspace-navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-[69px] flex-col items-center transition-transform lg:translate-x-0 lg:py-6 ${mobileOpen ? "translate-x-0 pb-6 pt-20" : "-translate-x-full py-6"}`}
        style={{ backgroundColor: color }}
      >
        {navigation}
      </aside>

      <div className="min-h-screen lg:ml-[69px]">
        <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between border-b border-[#e8ecef] bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            {!mobileOpen ? (
              <button
                type="button"
                className="rounded-xl border border-[#dfe5ea] p-2 lg:hidden"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
                aria-controls="workspace-navigation"
                aria-expanded="false"
              >
                <Menu className="size-5" />
              </button>
            ) : null}
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8a97a3]">
                HeyHomex workspace
              </p>
              <h1 className="text-lg font-bold text-[#121a22]">{label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href={notificationsHref}
              className="relative rounded-xl border border-[#e2e7eb] p-2.5 text-[#536170] hover:bg-[#f4f6f8]"
              aria-label="Notifications"
            >
              <Bell className="size-5" />
              <span className="absolute right-2 top-2 size-2 rounded-full bg-[#ff6666] ring-2 ring-white" />
            </Link>
            <div className="relative">
              <button
                type="button"
                disabled={busy}
                onClick={() => setRoleOpen((value) => !value)}
                className="flex items-center gap-2 rounded-xl border border-[#e2e7eb] p-1.5 pr-2.5 hover:bg-[#f4f6f8] disabled:opacity-60"
                aria-expanded={roleOpen}
              >
                <span className="grid size-8 place-items-center rounded-lg bg-[#18222c] text-sm font-bold text-white">
                  {user.first_name.charAt(0)}
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block text-sm font-bold leading-4">
                    {user.first_name}
                  </span>
                  <span className="block text-[11px] text-[#7b8793]">
                    {user.current_user_type.name}
                  </span>
                </span>
                <ChevronDown className="size-4 text-[#7b8793]" />
              </button>
              {roleOpen ? (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#e0e6eb] bg-white p-2 shadow-xl">
                  <div className="border-b border-[#edf0f2] px-3 py-2">
                    <p className="truncate text-sm font-bold">{user.name}</p>
                    <p className="truncate text-xs text-[#75818d]">
                      {user.email}
                    </p>
                  </div>
                  <p className="px-3 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#98a3ad]">
                    Switch workspace
                  </p>
                  {user.user_type.map((role) => (
                    <button
                      type="button"
                      key={role.id}
                      onClick={() => switchRole(role.id)}
                      className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-[#f3f5f7] ${role.id === user.current_user_type.id ? "font-bold text-[#121a22]" : "text-[#566573]"}`}
                    >
                      <CircleUserRound className="size-4" /> {role.name}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={logout}
                    className="mt-2 flex w-full items-center gap-2 rounded-xl border-t border-[#edf0f2] px-3 py-2.5 text-left text-sm font-semibold text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="size-4" /> Sign out
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>
        <main className="px-4 py-5 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
