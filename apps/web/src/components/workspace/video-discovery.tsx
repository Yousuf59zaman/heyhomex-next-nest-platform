import Link from "next/link";
import { Film, SearchX, SlidersHorizontal } from "lucide-react";
import { DiscoveryMap, type DiscoveryMapItem } from "./discovery-map";
import {
  DiscoveryTabs,
  ViewToggle,
  type PropertySearchParams,
} from "./property-search";
import { VideoGrid } from "./video-grid";
import { serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type { ListResponse, VideoItem } from "@/types/property";

interface VideoFiltersResponse {
  status: boolean;
  data: {
    categories: Array<{ id: string; name: string; slug: string }>;
    tags: Array<{ id: string; value: string }>;
  };
}

const queryFields = [
  "category",
  "tag",
  "top_left_lat",
  "top_left_lng",
  "bottom_right_lat",
  "bottom_right_lng",
] as const;

export async function VideoDiscovery({
  basePath,
  searchParams,
}: {
  basePath: string;
  searchParams: Promise<PropertySearchParams>;
}) {
  const params = await searchParams;
  const token = await getSessionToken();
  const view = valueOf(params, "view") === "list" ? "list" : "map";
  const search = valueOf(params, "q") || valueOf(params, "search");
  const query = new URLSearchParams({
    page: valueOf(params, "page") || "1",
    length: view === "map" ? "6" : "9",
  });
  if (search) query.set("search", search);
  for (const field of queryFields) {
    const value = valueOf(params, field);
    if (value) query.set(field, value);
  }
  const markerQuery = new URLSearchParams(query);
  markerQuery.set("page", "1");
  markerQuery.set("length", "100");
  markerQuery.set("paginate", "false");

  const [response, markersResponse, filtersResponse] = await Promise.all([
    serverApi<ListResponse<VideoItem>>(
      `/api/v1/member-videos?${query}`,
      {},
      token ?? undefined,
    ),
    view === "map"
      ? serverApi<ListResponse<VideoItem>>(
          `/api/v1/member-videos?${markerQuery}`,
          {},
          token ?? undefined,
        )
      : Promise.resolve(null),
    serverApi<VideoFiltersResponse>("/api/videos/filters"),
  ]);
  const { data: videos, meta } = response.data;
  const markerVideos = markersResponse?.data.data ?? videos;
  const mapItems: DiscoveryMapItem[] = markerVideos.map((video) => ({
    id: video.id,
    title: video.title,
    subtitle: video.address ?? video.channel.name,
    href: `${basePath}/watch/${video.id}`,
    markerLabel: "Play",
    location: video.location,
  }));

  const hrefWith = (updates: Record<string, string | null>) => {
    const next = currentQuery(params);
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    return `${basePath}/videos?${next.toString()}`;
  };

  return (
    <div className="mx-auto max-w-[1500px]">
      <DiscoveryTabs basePath={basePath} active="videos" />
      <section className="rounded-3xl bg-[#18222c] px-5 py-7 text-white sm:px-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/55">
              Neighborhood and market intelligence
            </p>
            <h1 className="mt-2 text-3xl font-bold">Community video library</h1>
            <p className="mt-2 text-sm text-white/60">
              Search market guides, filter topics, save favorites, or browse
              videos by map area.
            </p>
          </div>
          <ViewToggle
            view={view}
            listHref={hrefWith({ view: "list", page: "1" })}
            mapHref={hrefWith({ view: "map", page: "1" })}
          />
        </div>
        <form
          action={`${basePath}/videos`}
          className="mt-6 grid gap-3 md:grid-cols-[minmax(0,2fr)_1fr_1fr_auto]"
        >
          <input type="hidden" name="view" value={view} />
          <input
            name="q"
            defaultValue={search}
            placeholder="Search title, channel, or topic"
            className="filter-control"
          />
          <select
            name="category"
            defaultValue={valueOf(params, "category")}
            className="filter-control"
          >
            <option value="">All categories</option>
            {filtersResponse.data.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <select
            name="tag"
            defaultValue={valueOf(params, "tag")}
            className="filter-control"
          >
            <option value="">All tags</option>
            {filtersResponse.data.tags.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.value}
              </option>
            ))}
          </select>
          <button className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#ff6666] px-5 py-3 text-sm font-bold text-white hover:bg-[#ef5959]">
            <SlidersHorizontal className="size-4" /> Search
          </button>
        </form>
      </section>

      <div className="mb-5 mt-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-[#75828e]">{meta.total} videos found</p>
          <h2 className="mt-1 text-2xl font-bold">
            {view === "map" ? "Videos in this map area" : "Media library"}
          </h2>
        </div>
        {search || queryFields.some((field) => valueOf(params, field)) ? (
          <Link
            href={`${basePath}/videos?view=${view}`}
            className="pagination-link"
          >
            Clear filters
          </Link>
        ) : null}
      </div>

      {view === "map" ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_560px] xl:items-stretch">
          <DiscoveryMap
            key={queryFields
              .slice(2)
              .map((field) => valueOf(params, field))
              .join(":")}
            items={mapItems}
            basePath={`${basePath}/videos`}
            entityLabel="videos"
          />
          <section className="max-h-[680px] overflow-y-auto rounded-3xl border border-[#dfe5e9] bg-[#f7f9fa] p-4">
            <VideoResults videos={videos} basePath={basePath} compact />
            <Pagination meta={meta} hrefWith={hrefWith} />
          </section>
        </div>
      ) : (
        <>
          <VideoResults videos={videos} basePath={basePath} />
          <Pagination meta={meta} hrefWith={hrefWith} />
        </>
      )}
    </div>
  );
}

function VideoResults({
  videos,
  basePath,
  compact = false,
}: {
  videos: VideoItem[];
  basePath: string;
  compact?: boolean;
}) {
  if (!videos.length) {
    return (
      <div className="empty-panel">
        <SearchX className="mx-auto size-10" />
        <h3 className="mt-3 font-bold">No videos in this area</h3>
        <p className="mt-1 text-sm">Try a broader search or reset the map.</p>
      </div>
    );
  }
  return compact ? (
    <div className="[&>div]:grid-cols-1">
      <VideoGrid videos={videos} basePath={basePath} />
    </div>
  ) : (
    <VideoGrid videos={videos} basePath={basePath} />
  );
}

function Pagination({
  meta,
  hrefWith,
}: {
  meta: ListResponse<unknown>["data"]["meta"];
  hrefWith: (updates: Record<string, string | null>) => string;
}) {
  if (meta.last_page <= 1) return null;
  return (
    <nav
      className="mt-7 flex items-center justify-center gap-3"
      aria-label="Video pagination"
    >
      {meta.current_page > 1 ? (
        <Link
          className="pagination-link"
          href={hrefWith({ page: String(meta.current_page - 1) })}
        >
          Previous
        </Link>
      ) : null}
      <span className="inline-flex items-center gap-2 text-sm text-[#75828e]">
        <Film className="size-4" /> Page {meta.current_page} of {meta.last_page}
      </span>
      {meta.current_page < meta.last_page ? (
        <Link
          className="pagination-link"
          href={hrefWith({ page: String(meta.current_page + 1) })}
        >
          Next
        </Link>
      ) : null}
    </nav>
  );
}

function valueOf(params: PropertySearchParams, key: string) {
  const value = params[key];
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function currentQuery(params: PropertySearchParams) {
  const query = new URLSearchParams();
  for (const [key, raw] of Object.entries(params)) {
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (value) query.set(key, value);
  }
  return query;
}
