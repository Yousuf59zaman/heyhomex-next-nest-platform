import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Bookmark, Home, PlayCircle, Sparkles } from "lucide-react";
import { serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import { PropertyCard } from "@/components/properties/property-card";
import { DashboardSearch } from "./dashboard-search";
import type { ListResponse, PropertyItem, VideoItem } from "@/types/property";
import type { SessionUser } from "@/types/auth";

const personaCopy = {
  kamaina: {
    eyebrow: "Kama'aina living",
    title: "Find the home that fits your island life",
    description:
      "Explore local neighborhoods, save the homes you love, and compare the details that matter most.",
    accent: "#ff6666",
  },
  military: {
    eyebrow: "Military relocation",
    title: "A smoother move starts with the right home",
    description:
      "Browse relocation-ready listings and practical community resources for your next assignment.",
    accent: "#6e9ef3",
  },
  investor: {
    eyebrow: "Investor workspace",
    title: "Turn local insight into smarter decisions",
    description:
      "Review promising listings, market media, and saved opportunities in one focused workspace.",
    accent: "#333365",
  },
} as const;

export async function CitizenDashboard({
  user,
  persona,
}: {
  user: SessionUser;
  persona: keyof typeof personaCopy;
}) {
  const basePath = `/${persona}`;
  const token = await getSessionToken();
  const [propertyResult, videoResult, favoriteResult] =
    await Promise.allSettled([
      serverApi<ListResponse<PropertyItem>>(
        token
          ? "/api/v1/member-properties?page=1&length=6"
          : "/api/v1/property?page=1&length=6",
        {},
        token ?? undefined,
      ),
      serverApi<ListResponse<VideoItem>>(
        token
          ? "/api/v1/member-videos?page=1&length=3"
          : "/api/videos/list?page=1&limit=3",
        {},
        token ?? undefined,
      ),
      token
        ? serverApi<ListResponse<PropertyItem>>(
            "/api/v1/favorite-properties/list?page=1&length=6",
            {},
            token,
          )
        : Promise.resolve({
            status: true,
            data: {
              data: [],
              meta: {
                current_page: 1,
                last_page: 1,
                per_page: 6,
                from: null,
                to: null,
                total: 0,
              },
            },
          }),
    ]);
  const properties =
    propertyResult.status === "fulfilled" ? propertyResult.value.data.data : [];
  const totalProperties =
    propertyResult.status === "fulfilled"
      ? propertyResult.value.data.meta.total
      : 0;
  const videos =
    videoResult.status === "fulfilled" ? videoResult.value.data.data : [];
  const totalVideos =
    videoResult.status === "fulfilled" ? videoResult.value.data.meta.total : 0;
  const favorites =
    favoriteResult.status === "fulfilled" ? favoriteResult.value.data.data : [];
  const totalFavorites =
    favoriteResult.status === "fulfilled"
      ? favoriteResult.value.data.meta.total
      : 0;
  const copy = personaCopy[persona];

  return (
    <div className="mx-auto max-w-[1500px] space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-[#18222c] px-5 py-8 text-white shadow-xl sm:px-8 lg:px-10">
        <div className="absolute inset-y-0 right-0 hidden w-1/2 opacity-30 lg:block">
          <Image
            src="/images/dashboard/map.png"
            alt=""
            fill
            sizes="50vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#18222c] to-transparent" />
        </div>
        <div className="relative max-w-3xl">
          <p
            className="text-xs font-bold uppercase tracking-[0.22em]"
            style={{ color: copy.accent }}
          >
            {copy.eyebrow}
          </p>
          <h2 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl">
            Welcome back, {user.first_name}.<br />
            {copy.title}
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-6 text-white/70 sm:text-base">
            {copy.description}
          </p>
          <div className="mt-7">
            <DashboardSearch basePath={basePath} />
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <Link
          href={`${basePath}/search`}
          className="rounded-2xl border border-[#e1e6ea] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
        >
          <span className="grid size-10 place-items-center rounded-xl bg-[#edf1f4] text-[#18222c]">
            <Home className="size-5" />
          </span>
          <p className="mt-4 text-2xl font-bold">{totalProperties}</p>
          <p className="text-sm text-[#73808c]">
            Featured homes ready to explore
          </p>
        </Link>
        <Link
          href={`${basePath}/favorites`}
          className="rounded-2xl border border-[#e1e6ea] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
        >
          <span className="grid size-10 place-items-center rounded-xl bg-[#fff0f0] text-[#ff6666]">
            <Bookmark className="size-5" />
          </span>
          <p className="mt-4 text-2xl font-bold">{totalFavorites}</p>
          <p className="text-sm text-[#73808c]">
            Saved properties in your shortlist
          </p>
        </Link>
        <Link
          href={`${basePath}/videos`}
          className="rounded-2xl border border-[#e1e6ea] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
        >
          <span className="grid size-10 place-items-center rounded-xl bg-[#eef3ff] text-[#4c78d8]">
            <PlayCircle className="size-5" />
          </span>
          <p className="mt-4 text-2xl font-bold">{totalVideos}</p>
          <p className="text-sm text-[#73808c]">
            Fresh neighborhood and market guides
          </p>
        </Link>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8c98a3]">
              Recommended for you
            </p>
            <h2 className="mt-1 text-2xl font-bold">
              Homes worth a closer look
            </h2>
          </div>
          <Link
            href={`${basePath}/search`}
            className="flex items-center gap-1 text-sm font-bold text-[#394b5b]"
          >
            View all <ArrowRight className="size-4" />
          </Link>
        </div>
        {properties.length ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {properties.map((property) => (
              <PropertyCard
                key={property.id}
                property={{
                  ...property,
                  is_favorite:
                    property.is_favorite ||
                    favorites.some(({ id }) => id === property.id),
                }}
                basePath={basePath}
              />
            ))}
          </div>
        ) : (
          <EmptyState title="No properties found" />
        )}
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.45fr_1fr]">
        <div>
          <div className="mb-4 flex items-end justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8c98a3]">
                Media library
              </p>
              <h2 className="mt-1 text-2xl font-bold">Learn the market</h2>
            </div>
            <Link href={`${basePath}/videos`} className="text-sm font-bold">
              See all
            </Link>
          </div>
          {videos.length ? (
            <div className="grid gap-4 sm:grid-cols-3">
              {videos.map((video) => (
                <Link
                  key={video.id}
                  href={`${basePath}/watch/${video.id}`}
                  className="group overflow-hidden rounded-2xl border border-[#e1e6ea] bg-white"
                >
                  <div className="relative aspect-video bg-[#dfe5e9]">
                    {video.video_image ? (
                      <Image
                        src={video.video_image}
                        alt={video.title}
                        fill
                        sizes="(max-width: 640px) 100vw, 33vw"
                        className="object-cover"
                      />
                    ) : null}
                    <span className="absolute inset-0 grid place-items-center bg-black/10 transition group-hover:bg-black/30">
                      <PlayCircle className="size-9 text-white drop-shadow" />
                    </span>
                  </div>
                  <div className="p-3">
                    <p className="line-clamp-2 text-sm font-bold">
                      {video.title}
                    </p>
                    <p className="mt-1 text-xs text-[#7d8994]">
                      {video.channel.name} · {video.duration}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState title="No videos available" />
          )}
        </div>
        <div className="rounded-3xl bg-[#18222c] p-6 text-white">
          <span className="grid size-11 place-items-center rounded-xl bg-white/10">
            <Sparkles className="size-5" />
          </span>
          <h3 className="mt-5 text-xl font-bold">Lifestyle fit report</h3>
          <p className="mt-2 text-sm leading-6 text-white/65">
            Compare nearby schools, commute options, daily essentials, and
            neighborhood fit for a selected property.
          </p>
          <Link
            href={
              properties[0]
                ? `${basePath}/analyze?property_id=${encodeURIComponent(properties[0].id)}`
                : `${basePath}/search`
            }
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-[#18222c]"
          >
            Analyze a property <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}

function EmptyState({ title }: { title: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#ccd5dc] bg-white px-6 py-12 text-center text-sm text-[#73808c]">
      {title}
    </div>
  );
}
