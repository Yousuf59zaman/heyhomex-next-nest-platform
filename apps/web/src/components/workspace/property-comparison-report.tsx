"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Bath,
  BedDouble,
  Building2,
  CheckCircle2,
  Clock3,
  Download,
  ExternalLink,
  Info,
  MapPin,
  Maximize2,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import type {
  LifestyleReportPayload,
  LifestyleReportResponse,
} from "@/types/property";

const roleTheme: Record<string, { accent: string; soft: string; title: string }> = {
  kamaina: { accent: "#ff6666", soft: "#fff1f1", title: "Kama'aina Local Family Profile" },
  military: { accent: "#5f8fe8", soft: "#eef4ff", title: "Military Relocation Profile" },
  investor: { accent: "#4e4e8e", soft: "#f0f0fa", title: "Investor Strategy Profile" },
  advertiser: { accent: "#e16f45", soft: "#fff2ec", title: "Advertiser Lifestyle Profile" },
};

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function PropertyComparisonReport({
  report,
  meta,
  role,
  backHref,
  propertyBasePath,
}: {
  report: LifestyleReportPayload;
  meta: LifestyleReportResponse["meta"];
  role: string;
  backHref: string;
  propertyBasePath?: string;
}) {
  const theme = roleTheme[role] ?? roleTheme.kamaina;
  const breakdown = Object.entries(report.score_breakdown);

  return (
    <div className="mx-auto max-w-6xl pb-12" id="lifestyle-report">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={backHref} className="back-link">
          <ArrowLeft className="size-4" /> Back to search
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl border border-[#dce2e7] bg-white px-4 py-2.5 text-sm font-bold text-[#18222c] shadow-sm"
        >
          <Download className="size-4" /> Save as PDF
        </button>
      </div>

      <header className="overflow-hidden rounded-[28px] bg-[#18222c] text-white shadow-xl">
        <div className="grid lg:grid-cols-[1.2fr_0.8fr]">
          <div className="relative min-h-[360px] bg-[#31404d]">
            {report.image_url ? (
              <Image
                src={report.image_url}
                alt={report.property_name}
                fill
                sizes="(max-width: 1024px) 100vw, 60vw"
                className="object-cover"
                priority
              />
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
              <span
                className="inline-flex rounded-full px-3 py-1 text-xs font-bold"
                style={{ backgroundColor: theme.accent }}
              >
                Lifestyle Report
              </span>
              <p className="mt-3 text-xs font-bold uppercase tracking-[0.18em] text-white/65">
                {theme.title}
              </p>
              <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
                {report.property_name}
              </h1>
              <p className="mt-2 flex items-start gap-2 text-sm text-white/75">
                <MapPin className="mt-0.5 size-4 shrink-0" />
                {report.property_location}
              </p>
            </div>
          </div>
          <div className="flex flex-col justify-center p-6 sm:p-8">
            <div className="flex items-center gap-5">
              <div
                className="grid size-28 shrink-0 place-items-center rounded-full p-2"
                style={{
                  background: `conic-gradient(${theme.accent} ${report.fit_score * 3.6}deg, #35434f 0deg)`,
                }}
              >
                <div className="grid size-full place-items-center rounded-full bg-[#18222c] text-center">
                  <span>
                    <strong className="block text-3xl">{report.fit_score}</strong>
                    <span className="text-xs text-white/60">out of 100</span>
                  </span>
                </div>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.17em] text-white/55">
                  Lifestyle fit score
                </p>
                <h2 className="mt-2 text-xl font-bold">
                  {report.lifestyle_match}
                </h2>
              </div>
            </div>
            <div className="mt-7 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4 lg:grid-cols-2">
              <HeroFact icon={<BedDouble />} value={`${report.beds} beds`} />
              <HeroFact icon={<Bath />} value={`${report.baths} baths`} />
              <HeroFact icon={<Maximize2 />} value={`${report.square_feet.toLocaleString("en-US")} ft²`} />
              <HeroFact icon={<Building2 />} value={report.property_type} />
            </div>
            <p className="mt-6 text-3xl font-bold">{report.price_display}</p>
          </div>
        </div>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <section className="rounded-3xl border border-[#e3e7ea] bg-white p-6 shadow-sm sm:p-8">
          <p className="section-eyebrow">Personalized summary</p>
          <h2 className="mt-2 text-2xl font-bold">How this home fits</h2>
          <p className="mt-4 text-base leading-7 text-[#566674]">
            {report.conversational_summary}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {report.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full px-3 py-1.5 text-xs font-bold"
                style={{ backgroundColor: theme.soft, color: theme.accent }}
              >
                {tag}
              </span>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-[#e3e7ea] bg-white p-6 shadow-sm sm:p-8">
          <p className="section-eyebrow">Score breakdown</p>
          <div className="mt-5 space-y-4">
            {breakdown.map(([key, score]) => (
              <div key={key}>
                <div className="flex justify-between gap-3 text-sm">
                  <span className="font-bold">{label(key)}</span>
                  <span className="font-bold">{score}/100</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#edf0f2]">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.max(0, Math.min(100, score))}%`, backgroundColor: theme.accent }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-3xl border border-[#e3e7ea] bg-white p-6 shadow-sm sm:p-8">
        <p className="section-eyebrow">Why it may fit</p>
        <h2 className="mt-2 text-2xl font-bold">Profile-to-property signals</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {report.why_fits.map((point) => (
            <article key={point.title} className="rounded-2xl bg-[#f6f7f7] p-5">
              <span className="text-2xl" aria-hidden="true">{point.icon}</span>
              <h3 className="mt-3 font-bold">{point.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#667682]">{point.description}</p>
            </article>
          ))}
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-[#e3e7ea] bg-white p-6 shadow-sm sm:p-8">
          <p className="section-eyebrow">Neighborhood snapshot</p>
          <div className="mt-5 space-y-3">
            {Object.entries(report.neighborhood_snapshot).map(([key, value]) => (
              <div key={key} className="flex gap-3 rounded-2xl bg-[#f6f7f7] p-4">
                <MapPin className="mt-0.5 size-5 shrink-0" style={{ color: theme.accent }} />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-[#84909a]">{label(key)}</p>
                  <p className="mt-1 text-sm font-semibold">{value}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-3xl border border-[#e3e7ea] bg-white p-6 shadow-sm sm:p-8">
          <p className="section-eyebrow">Local due diligence</p>
          <h2 className="mt-2 text-xl font-bold">{report.commute_family_living_heading}</h2>
          <div className="mt-5 space-y-4">
            {report.commute_family_living.map((point) => (
              <div key={point.description} className="flex gap-3 text-sm leading-6 text-[#5f6f7c]">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0" style={{ color: theme.accent }} />
                <p>{point.description}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-3xl border border-dashed border-[#cfd8df] bg-[#f7f9fa] p-6 sm:p-8">
        <div className="flex gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-[#536675] shadow-sm">
            <Info className="size-5" />
          </span>
          <div>
            <h2 className="font-bold">Verified nearby travel data</h2>
            <p className="mt-1 text-sm leading-6 text-[#667682]">{report.nearby_provider.message}</p>
            <p className="mt-2 text-xs text-[#84909a]">No external places, school, commute, or demographic claims are fabricated in reviewer mode.</p>
          </div>
        </div>
      </section>

      {report.similar_homes.length ? (
        <section className="mt-8">
          <p className="section-eyebrow">Comparable listings</p>
          <h2 className="mt-2 text-2xl font-bold">Similar homes to review</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {report.similar_homes.map((home) => (
              <article key={home.id} className="overflow-hidden rounded-2xl border border-[#e1e6ea] bg-white shadow-sm">
                <div className="relative aspect-[16/10] bg-[#e8edf1]">
                  {home.image_url ? <Image src={home.image_url} alt={home.name} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" /> : null}
                  <span className="absolute left-3 top-3 rounded-full bg-[#18222c]/90 px-3 py-1 text-xs font-bold text-white">{home.match_pct}% match</span>
                </div>
                <div className="p-4">
                  <h3 className="font-bold">{home.name}</h3>
                  <p className="mt-1 text-xs text-[#7a8791]">{home.address}</p>
                  <p className="mt-3 text-lg font-bold">{home.price_display || money.format(home.price)}</p>
                  <p className="mt-2 text-xs text-[#667682]">{home.beds} beds · {home.baths} baths · {home.square_feet.toLocaleString("en-US")} ft²</p>
                  {propertyBasePath ? (
                    <Link href={`${propertyBasePath}/property/${home.slug}`} className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-[#3e5f7b]">
                      View listing <ExternalLink className="size-3.5" />
                    </Link>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {report.recommended_videos.length ? (
        <section className="mt-8">
          <p className="section-eyebrow">Recommended media</p>
          <h2 className="mt-2 text-2xl font-bold">Videos you might like</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {report.recommended_videos.map((video) => (
              <article key={video.id} className="overflow-hidden rounded-2xl border border-[#e1e6ea] bg-white shadow-sm">
                <div className="relative aspect-video bg-[#dfe5e9]">
                  {video.video_image ? <Image src={video.video_image} alt={video.title} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" /> : null}
                  <span className="absolute inset-0 grid place-items-center bg-black/15"><PlayCircle className="size-10 text-white drop-shadow" /></span>
                </div>
                <div className="p-4">
                  <h3 className="line-clamp-2 font-bold">{video.title}</h3>
                  <p className="mt-1 text-xs text-[#7a8791]">{video.channel.name}</p>
                  {propertyBasePath ? (
                    <Link href={`${propertyBasePath}/watch/${video.id}`} className="mt-4 inline-flex text-sm font-bold text-[#3e5f7b]">Watch video</Link>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <footer className="mt-8 rounded-2xl bg-[#18222c] p-5 text-white sm:flex sm:items-center sm:justify-between sm:gap-5">
        <div className="flex gap-3">
          <Sparkles className="mt-0.5 size-5 shrink-0" style={{ color: theme.accent }} />
          <div>
            <p className="text-sm font-bold">Explainable reviewer-mode report</p>
            <p className="mt-1 text-xs leading-5 text-white/60">{report.scoring_method}</p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 text-xs text-white/60 sm:mt-0 sm:text-right">
          <Clock3 className="size-4" />
          <span>{meta.cached ? "Saved report reused" : "Fresh report generated"} · {meta.remaining} of {meta.daily_limit} fresh reports left today</span>
        </div>
      </footer>
    </div>
  );
}

export function LifestyleReportState({
  title,
  message,
  href,
  action,
}: {
  title: string;
  message: string;
  href: string;
  action: string;
}) {
  return (
    <div className="mx-auto grid min-h-[65vh] max-w-lg place-items-center py-10">
      <section className="w-full rounded-3xl border border-[#dfe5e9] bg-white p-8 text-center shadow-sm">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#eef2f5] text-[#31485a]">
          <Sparkles className="size-7" />
        </span>
        <h1 className="mt-5 text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-[#6d7a86]">{message}</p>
        <Link href={href} className="mt-6 inline-flex rounded-xl bg-[#18222c] px-5 py-3 text-sm font-bold text-white">
          {action}
        </Link>
      </section>
    </div>
  );
}

function HeroFact({ icon, value }: { icon: React.ReactNode; value: string }) {
  return (
    <span className="flex items-center gap-2 rounded-xl bg-white/8 px-3 py-2 text-xs font-semibold text-white/80">
      <span className="[&>svg]:size-4">{icon}</span> {value}
    </span>
  );
}

function label(value: string) {
  return value
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
