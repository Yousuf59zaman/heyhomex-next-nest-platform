import Link from "next/link";
import { Heart, Home, Search, Video } from "lucide-react";
import { PropertyCard } from "@/components/properties/property-card";
import { VideoGrid } from "@/components/workspace/video-grid";
import { serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type { ListResponse, PropertyItem, VideoItem } from "@/types/property";

type FavoriteParams = Record<string, string | string[] | undefined>;

export default async function FavoritesPage({
  params,
  searchParams,
}: {
  params: Promise<{ persona: string }>;
  searchParams: Promise<FavoriteParams>;
}) {
  const [{ persona }, queryParams, token] = await Promise.all([
    params,
    searchParams,
    getSessionToken(),
  ]);
  const tab =
    valueOf(queryParams, "tab") === "videos" ? "videos" : "properties";
  const search = valueOf(queryParams, "q");
  const page = valueOf(queryParams, "page") || "1";
  const query = new URLSearchParams({ page, length: "9" });
  if (search) query.set("search", search);
  const countQuery = new URLSearchParams({ page: "1", length: "1" });
  if (search) countQuery.set("search", search);

  const [propertyResponse, videoResponse] = await Promise.all([
    serverApi<ListResponse<PropertyItem>>(
      `/api/v1/favorite-properties/list?${tab === "properties" ? query : countQuery}`,
      {},
      token ?? undefined,
    ),
    serverApi<ListResponse<VideoItem>>(
      `/api/v1/favorite-videos/list?${tab === "videos" ? query : countQuery}`,
      {},
      token ?? undefined,
    ),
  ]);
  const activeResponse =
    tab === "properties" ? propertyResponse : videoResponse;
  const activeMeta = activeResponse.data.meta;
  const basePath = `/${persona}/favorites`;
  const hrefWith = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams();
    if (search) next.set("q", search);
    next.set("tab", tab);
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    return `${basePath}?${next}`;
  };

  return (
    <div className="mx-auto max-w-[1500px]">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="section-eyebrow">Your saved collection</p>
          <h1 className="mt-1 text-3xl font-bold">Favorites</h1>
          <p className="mt-2 text-sm text-[#74818d]">
            Keep homes and market videos together for quick comparison.
          </p>
        </div>
        <form action={basePath} className="flex w-full max-w-xl gap-2">
          <input type="hidden" name="tab" value={tab} />
          <label className="relative flex-1">
            <span className="sr-only">Search favorites</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[#83909a]" />
            <input
              name="q"
              defaultValue={search}
              placeholder={`Search saved ${tab}`}
              className="filter-control pl-9"
            />
          </label>
          <button className="rounded-xl bg-[#18222c] px-5 text-sm font-bold text-white">
            Search
          </button>
          {search ? (
            <Link href={`${basePath}?tab=${tab}`} className="pagination-link">
              Clear
            </Link>
          ) : null}
        </form>
      </div>

      <nav
        className="my-6 grid max-w-lg grid-cols-2 rounded-xl bg-white p-1.5 shadow-sm"
        aria-label="Favorite type"
      >
        <Link
          href={`${basePath}?tab=properties${search ? `&q=${encodeURIComponent(search)}` : ""}`}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-bold ${tab === "properties" ? "bg-[#18222c] text-white" : "bg-[#f0f2f4] text-[#566674]"}`}
        >
          <Home className="size-4" /> Properties{" "}
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs">
            {propertyResponse.data.meta.total}
          </span>
        </Link>
        <Link
          href={`${basePath}?tab=videos${search ? `&q=${encodeURIComponent(search)}` : ""}`}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-bold ${tab === "videos" ? "bg-[#18222c] text-white" : "bg-[#f0f2f4] text-[#566674]"}`}
        >
          <Video className="size-4" /> Videos{" "}
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs">
            {videoResponse.data.meta.total}
          </span>
        </Link>
      </nav>

      {tab === "properties" ? (
        propertyResponse.data.data.length ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {propertyResponse.data.data.map((property) => (
              <PropertyCard
                key={property.id}
                property={{ ...property, is_favorite: true }}
                basePath={`/${persona}`}
                refreshOnFavoriteChange
              />
            ))}
          </div>
        ) : (
          <EmptyFavorites kind="properties" browseHref={`/${persona}/search`} />
        )
      ) : videoResponse.data.data.length ? (
        <VideoGrid
          videos={videoResponse.data.data}
          basePath={`/${persona}`}
          refreshOnFavoriteChange
        />
      ) : (
        <EmptyFavorites kind="videos" browseHref={`/${persona}/videos`} />
      )}

      {activeMeta.last_page > 1 ? (
        <nav
          className="mt-8 flex items-center justify-center gap-3"
          aria-label="Favorites pagination"
        >
          {activeMeta.current_page > 1 ? (
            <Link
              className="pagination-link"
              href={hrefWith({ page: String(activeMeta.current_page - 1) })}
            >
              Previous
            </Link>
          ) : null}
          <span className="text-sm text-[#75828e]">
            Page {activeMeta.current_page} of {activeMeta.last_page}
          </span>
          {activeMeta.current_page < activeMeta.last_page ? (
            <Link
              className="pagination-link"
              href={hrefWith({ page: String(activeMeta.current_page + 1) })}
            >
              Next
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}

function EmptyFavorites({
  kind,
  browseHref,
}: {
  kind: "properties" | "videos";
  browseHref: string;
}) {
  return (
    <div className="empty-panel">
      <Heart className="mx-auto size-10 text-[#ff6666]" />
      <h3 className="mt-3 text-lg font-bold">No saved {kind}</h3>
      <p className="mt-1 text-sm text-[#74818d]">
        Use a heart button to build your personal collection.
      </p>
      <Link
        href={browseHref}
        className="mt-5 inline-flex rounded-xl bg-[#18222c] px-5 py-3 text-sm font-bold text-white"
      >
        Browse {kind}
      </Link>
    </div>
  );
}

function valueOf(params: FavoriteParams, key: string) {
  const value = params[key];
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}
