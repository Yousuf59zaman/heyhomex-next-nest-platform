"use client";

import Image from "next/image";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import {
  ReviewerAccessModal,
  type AccessView,
} from "@/components/auth/reviewer-access-modal";
import type { RoleSlug } from "@/types/auth";

export function GuestHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [initialRole, setInitialRole] = useState<RoleSlug>();
  const [initialView, setInitialView] = useState<AccessView>("signin");

  const openAccess = (view: AccessView, role?: RoleSlug) => {
    setInitialView(view);
    setInitialRole(role);
    setModalOpen(true);
    setMobileOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-50 bg-[#121a22] text-white shadow-sm">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between px-5 md:px-8 lg:px-12">
          <div className="hidden items-center gap-3 md:flex">
            <button
              className="guest-outline-button"
              onClick={() => openAccess("signin", "ADVERTISER")}
            >
              Advertiser&apos;s Panel
            </button>
            <button
              className="guest-outline-button"
              onClick={() => openAccess("signin", "AGENT")}
            >
              Agent Panel
            </button>
          </div>

          <Link href="/" className="flex items-center gap-2 md:absolute md:left-1/2 md:-translate-x-1/2">
            <Image src="/images/home/home_logo.png" alt="HeyHomex" width={28} height={28} />
            <Image src="/images/logo.png" alt="Homex Hawaii" width={164} height={28} className="h-6 w-auto" />
          </Link>

          <div className="hidden items-center gap-4 md:flex">
            <button
              onClick={() => openAccess("signin")}
              className="text-sm font-semibold hover:text-white/75"
            >
              Sign In
            </button>
            <span className="h-5 w-px bg-[#566573]" />
            <button
              onClick={() => openAccess("signup", "KAMAINA")}
              className="rounded-lg bg-white px-5 py-2 text-sm font-semibold text-[#121a22] hover:bg-[#eef2f5]"
            >
              Sign Up
            </button>
          </div>

          <button
            type="button"
            className="rounded-lg p-2 md:hidden"
            onClick={() => setMobileOpen((value) => !value)}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X /> : <Menu />}
          </button>
        </div>
        {mobileOpen ? (
          <div className="space-y-2 border-t border-white/10 bg-[#1a2530] p-4 md:hidden">
            <button
              className="guest-mobile-button"
              onClick={() => openAccess("signin", "ADVERTISER")}
            >
              Advertiser&apos;s Panel
            </button>
            <button
              className="guest-mobile-button"
              onClick={() => openAccess("signin", "AGENT")}
            >
              Agent Panel
            </button>
            <button
              className="guest-mobile-button bg-white text-[#121a22]"
              onClick={() => openAccess("signin")}
            >
              Sign In
            </button>
            <button
              className="guest-mobile-button border-[#ff8585] bg-[#ff6666] text-white"
              onClick={() => openAccess("signup", "KAMAINA")}
            >
              Create Account
            </button>
            <button
              className="guest-mobile-button border-white/30 text-white/80"
              onClick={() => openAccess("reviewer")}
            >
              Reviewer Access
            </button>
          </div>
        ) : null}
      </header>
      <ReviewerAccessModal
        key={`${modalOpen}:${initialView}:${initialRole ?? "default"}`}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialRole={initialRole}
        initialView={initialView}
      />
    </>
  );
}
