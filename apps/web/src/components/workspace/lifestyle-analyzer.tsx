"use client";

import Image from "next/image";
import Link from "next/link";
import { AlertCircle, Check, Circle, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

const stepBlueprint = [
  {
    key: "profile",
    title: "Reviewing your profile",
    description: "Loading your saved preferences, budget, and priorities.",
    threshold: 20,
  },
  {
    key: "listing",
    title: "Reading the listing details",
    description: "Comparing price, space, property type, and location data.",
    threshold: 40,
  },
  {
    key: "lifestyle",
    title: "Matching your lifestyle",
    description: "Applying the active citizen profile to the property facts.",
    threshold: 60,
  },
  {
    key: "scoring",
    title: "Scoring fit and trade-offs",
    description: "Building an explainable breakdown without invented data.",
    threshold: 80,
  },
  {
    key: "report",
    title: "Writing your report",
    description: "Saving the report and preparing comparable homes and media.",
    threshold: 100,
  },
] as const;

export function LifestyleAnalyzer({
  persona,
  propertyId,
}: {
  persona: string;
  propertyId?: string;
}) {
  const router = useRouter();
  const [progress, setProgress] = useState(0);
  const [apiReady, setApiReady] = useState(false);
  const [error, setError] = useState("");
  const started = useRef(false);
  const hasCompleted = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!propertyId) return;
    const controller = new AbortController();
    void fetch(
      `/api/backend/v1/lifestyle-report?property_id=${encodeURIComponent(propertyId)}`,
      { cache: "no-store", signal: controller.signal },
    )
      .then(async (response) => {
        const payload = (await response.json().catch(() => null)) as {
          message?: string | string[];
        } | null;
        if (!response.ok) {
          const message = Array.isArray(payload?.message)
            ? payload.message.join(" ")
            : payload?.message;
          throw new Error(message || "The lifestyle report could not be generated.");
        }
        setApiReady(true);
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === "AbortError")
          return;
        setError(
          requestError instanceof Error
            ? requestError.message
            : "The lifestyle report could not be generated.",
        );
      });
    return () => controller.abort();
  }, [propertyId]);

  useEffect(() => {
    if (error) return;
    const interval = window.setInterval(() => {
      setProgress((current) => {
        const ceiling = apiReady ? 100 : 92;
        if (current >= ceiling) return ceiling;
        return Math.min(ceiling, current + 3 + Math.random() * 5);
      });
    }, 650);
    return () => window.clearInterval(interval);
  }, [apiReady, error]);

  useEffect(() => {
    if (!apiReady || progress < 100 || hasCompleted.current || !propertyId)
      return;
    hasCompleted.current = true;
    const timeout = window.setTimeout(() => {
      router.push(
        `/${persona}/report?property_id=${encodeURIComponent(propertyId)}`,
      );
    }, 450);
    return () => window.clearTimeout(timeout);
  }, [apiReady, persona, progress, propertyId, router]);

  const steps = useMemo(
    () =>
      stepBlueprint.map((step, index) => {
        const previousThreshold =
          index === 0 ? 0 : stepBlueprint[index - 1].threshold;
        const status =
          progress >= step.threshold
            ? "done"
            : progress >= previousThreshold
              ? "active"
              : "pending";
        return { ...step, status };
      }),
    [progress],
  );
  const displayProgress = Math.min(100, Math.round(progress));
  const visibleError =
    error ||
    (!propertyId
      ? "Choose a property before generating its lifestyle report."
      : "");

  if (visibleError) {
    return (
      <section className="mx-auto grid min-h-[65vh] max-w-lg place-items-center px-4 py-12">
        <div className="w-full rounded-3xl border border-[#f0d7d7] bg-white p-8 text-center shadow-sm">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#fff1f1] text-[#ea4335]">
            <AlertCircle className="size-8" />
          </span>
          <h1 className="mt-5 text-2xl font-bold">Report unavailable</h1>
          <p className="mt-2 text-sm leading-6 text-[#697783]">
            {visibleError}
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            {propertyId ? (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#18222c] px-5 py-3 text-sm font-bold text-white"
              >
                <RefreshCw className="size-4" /> Try again
              </button>
            ) : null}
            <Link
              href={`/${persona}/search`}
              className="rounded-xl border border-[#dce2e7] px-5 py-3 text-sm font-bold text-[#18222c]"
            >
              Choose a property
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="flex w-full flex-col items-center gap-10 bg-white px-4 py-16 sm:py-20">
      <Image
        src="/images/logo.png"
        alt="HeyHomeX"
        width={64}
        height={64}
        className="size-16 object-contain"
        priority
      />
      <div className="flex flex-col items-center gap-2.5 text-center">
        <h1 className="text-xl font-bold leading-8 text-black sm:text-2xl sm:leading-10">
          Generating Lifestyle Report...{" "}
          <span className="text-[#ea4335]" aria-live="polite">
            {displayProgress}%
          </span>
        </h1>
        <p className="max-w-xl text-base leading-6 text-black sm:text-lg">
          We are comparing this listing with your saved profile and live
          catalog data.
        </p>
        <div
          className="sr-only"
          role="progressbar"
          aria-label="Lifestyle report generation"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={displayProgress}
        />
      </div>
      <div className="flex w-full max-w-md flex-col gap-3.5">
        {steps.map((step) => (
          <article
            key={step.key}
            className={`flex items-start gap-3.5 rounded-[10px] border px-4 py-3 transition-colors sm:gap-5 sm:px-5 sm:py-3.5 ${
              step.status === "active"
                ? "border-[#ea4335] bg-[#fff5f4]"
                : "border-[#e3e3e3] bg-[#f5f4ed]"
            }`}
          >
            <span
              className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${
                step.status === "done"
                  ? "bg-[#34a853] text-white"
                  : step.status === "active"
                    ? "animate-pulse border-2 border-[#ea4335] text-[#ea4335]"
                    : "text-[#d4d4d4]"
              }`}
              aria-hidden="true"
            >
              {step.status === "done" ? (
                <Check className="size-4" strokeWidth={2.5} />
              ) : step.status === "pending" ? (
                <Circle className="size-6" strokeWidth={2} />
              ) : null}
            </span>
            <div className="min-w-0 space-y-2">
              <h2
                className={`text-base font-semibold leading-5 sm:text-lg ${step.status === "pending" ? "text-[#6b7280]" : "text-black"}`}
              >
                {step.title}
              </h2>
              <p
                className={`text-sm leading-5 sm:text-base ${step.status === "pending" ? "text-[#6b7280]" : "text-black"}`}
              >
                {step.description}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
