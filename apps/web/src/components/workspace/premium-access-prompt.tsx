"use client";

import Link from "next/link";
import { Crown, LockKeyhole, X } from "lucide-react";
import { useEffect, useId, useState } from "react";

export function PremiumAccessPrompt({ persona }: { persona: string }) {
  const [open, setOpen] = useState(true);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  return (
    <>
      <div className="flex min-h-[60vh] items-center justify-center">
        <section className="flex w-full max-w-md flex-col items-center justify-center gap-4 rounded-xl border border-[#f4f4f6] bg-white p-8 sm:p-10">
          <span className="grid size-14 place-items-center rounded-full bg-[#f4f4f6]">
            <LockKeyhole className="size-7 text-[#9ca3af]" />
          </span>
          <div className="text-center">
            <h1 className="text-base font-semibold text-[#121a22]">
              Lifestyle Report
            </h1>
            <p className="mt-1 text-sm text-[#6b7280]">
              Upgrade to Premium to access your personalized lifestyle report
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-xl bg-[#18222c] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#121a22]"
          >
            Upgrade to Premium
          </button>
        </section>
      </div>

      {open ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target) setOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#fef3c7]">
                  <Crown className="size-5 text-[#d97706]" />
                </span>
                <h2
                  id={titleId}
                  className="text-lg font-semibold text-[#121a22]"
                >
                  Premium Access Required
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-[#eaecee] p-2"
                aria-label="Close premium access dialog"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-6 py-5">
              <span className="grid size-20 place-items-center rounded-full bg-[#f4f4f6]">
                <LockKeyhole className="size-10 text-[#6b7280]" />
              </span>
              <p className="text-center text-sm leading-6 text-[#283849]">
                This feature is only available to{" "}
                <strong>Premium subscribers</strong>. Upgrade your plan to
                unlock full access.
              </p>
              <div className="flex w-full flex-col gap-3">
                <Link
                  href={`/${persona}/subscription?tab=subscription`}
                  onClick={() => setOpen(false)}
                  className="w-full rounded-xl bg-[#18222c] px-6 py-3 text-center text-sm font-bold text-white transition-colors hover:bg-[#121a22]"
                >
                  Upgrade to Premium
                </Link>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="w-full rounded-xl border border-[#eaecee] bg-white px-6 py-3 text-sm font-medium text-[#283849] transition-colors hover:bg-[#f4f4f6]"
                >
                  Maybe Later
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
