import Link from "next/link";
import { Grid3X3, Map, SearchX, SlidersHorizontal } from "lucide-react";
import {
  DiscoveryMap,
  type DiscoveryMapItem,
} from "@/components/workspace/discovery-map";
import { PropertyCard } from "@/components/properties/property-card";
import { serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type { ListResponse, PropertyItem } from "@/types/property";

export type PropertySearchParams = Record<
  string,
  string | string[] | undefined
>;

const passthroughFilters = [
  "category",
  "home_type",
  "listing_type",
  "min_price",
  "max_price",
  "sort_by",
  "sort_order",
  "top_left_lat",
  "top_left_lng",
  "bottom_right_lat",
  "bottom_right_lng",
] as const;

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export async function PropertySearch({
  basePath,
  searchParams,
  allowFavorite = true,
}: {
  basePath: string;
  searchParams: Promise<PropertySearchParams>;
  allowFavorite?: boolean;
}) {
  const params = await searchParams;
  const token = await getSessionToken();
  const isCitizenWorkspace = basePath !== "";
  const view = valueOf(params, "view") === "list" ? "list" : "map";
  const search = valueOf(params, "q") || valueOf(params, "search");
  const query = new URLSearchParams({
    page: valueOf(params, "page") || "1",
    length: view === "map" ? "6" : "9",                                                                                                                                                                                                                                       
  });
  if (search) query.set("search", search);
  for (const filter of passthroughFilters) {
    const value = valueOf(params, filter);
    if (value) query.set(filter, value);
  }

  const endpoint = token ? "/api/v1/member-properties" : "/api/v1/property";
  const markerQuery = new URLSearchParams(query);
  markerQuery.set("page", "1");                 
  markerQuery.set("length", "100");
  markerQuery.set("paginate", "false");
  const [response, markerResponse] = await Promise.all([
    serverApi<ListResponse<PropertyItem>>(                       
      `${endpoint}?${query}`,
      {},
      token ?? undefined,
    ),
    view === "map"
      ? serverApi<ListResponse<PropertyItem>>(
          `${endpoint}?${markerQuery}`,
          {},
          token ?? undefined,
        )
      : Promise.resolve(null),
  ]);
  const { data: properties, meta } = response.data;
  const markerProperties = markerResponse?.data.data ?? properties;
  const mapItems: DiscoveryMapItem[] = markerProperties.map((property) => ({
    id: property.id,
    title: property.name,
    subtitle: `${property.address}, ${property.city}`,
    href: `${basePath}/property/${property.slug}`,
    markerLabel:
      property.listing_type === "RENT"
        ? `${compactMoney(property.price)}/mo`
        : compactMoney(property.price),
    location: property.location,
  }));

  const hrefWith = (updates: Record<string, string | null>) => {
    const next = currentQuery(params);
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    return `${basePath}/search?${next.toString()}`;
  };

  const pageHref = (page: number) => hrefWith({ page: String(page) });

  return (
    <div className="mx-auto max-w-[1500px]">
      {isCitizenWorkspace ? (
        <DiscoveryTabs basePath={basePath} active="home" />
      ) : null}

      <section className="rounded-3xl bg-[#18222c] px-5 py-7 text-white sm:px-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/55">
              Property discovery
            </p>
            <h1 className="mt-2 text-3xl font-bold">
              Find your next Hawai&apos;i home
            </h1>
            <p className="mt-2 text-sm text-white/60">
              Search, compare, save, and explore listings by visible map area.
            </p>
          </div>
          <ViewToggle
            listHref={hrefWith({ view: "list", page: "1" })}
            mapHref={hrefWith({ view: "map", page: "1" })}
            view={view}
          />
        </div>

        <form
          className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr_auto]"
          action={`${basePath}/search`}
        >
          <input type="hidden" name="view" value={view} />
          <input
            name="q"
            defaultValue={search}
            placeholder="Address, neighborhood, city or zip"
            className="filter-control"
          />
          <select
            name="category"
            defaultValue={valueOf(params, "category")}
            className="filter-control"
          >
            <option value="">All categories</option>
            <option>Residential</option>
            <option>Luxury</option>
          </select>
          <select
            name="home_type"
            defaultValue={valueOf(params, "home_type")}
            className="filter-control"
          >
            <option value="">All home types</option>
            <option>Single Family</option>
            <option>Condo</option>
          </select>
          <select
            name="listing_type"
            defaultValue={valueOf(params, "listing_type")}
            className="filter-control"
          >
            <option value="">Buy or rent</option>
            <option value="SALE">For sale</option>
            <option value="RENT">For rent</option>
          </select>
          <input
            name="min_price"
            type="number"
            min="0"
            step="10000"
            defaultValue={valueOf(params, "min_price")}
            placeholder="Min price"
            className="filter-control"
          />
          <input
            name="max_price"
            type="number"
            min="0"
            step="10000"
            defaultValue={valueOf(params, "max_price")}
            placeholder="Max price"
            className="filter-control"
          />
          <button className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#ff6666] px-5 py-3 text-sm font-bold text-white hover:bg-[#ef5959]">
            <SlidersHorizontal className="size-4" /> Search
          </button>
        </form>
      </section>

      <div className="mb-5 mt-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-[#75828e]">
            {meta.total} matching properties
          </p>
          <h2 className="mt-1 text-2xl font-bold">
            {view === "map" ? "Homes in this map area" : "Search results"}
          </h2>
        </div>
        <form
          action={`${basePath}/search`}
          className="flex flex-wrap items-center gap-2 text-sm"
        >
          {hiddenInputs(params, ["sort_by", "sort_order", "page"])}
          <select
            name="sort_by"
            defaultValue={valueOf(params, "sort_by") || "createdAt"}
            className="sort-control"
          >
            <option value="createdAt">Newest</option>
            <option value="price">Price</option>
            <option value="name">Name</option>
          </select>
          <select
            name="sort_order"
            defaultValue={valueOf(params, "sort_order") || "desc"}
            className="sort-control"
          >
            <option value="desc">High to low</option>
            <option value="asc">Low to high</option>
          </select>
          <button className="sort-control font-bold">Apply</button>
          {search || passthroughFilters.some((key) => valueOf(params, key)) ? (
            <Link
              href={`${basePath}/search?view=${view}`}
              className="pagination-link"
            >
              Clear filters
            </Link>
          ) : null}
        </form>
      </div>

      {view === "map" ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_520px] xl:items-stretch">
          <DiscoveryMap
            key={passthroughFilters
              .slice(7)
              .map((key) => valueOf(params, key))
              .join(":")}
            items={mapItems}
            basePath={`${basePath}/search`}
            entityLabel="homes"
          />
          <section className="max-h-[680px] overflow-y-auto rounded-3xl border border-[#dfe5e9] bg-[#f7f9fa] p-4">
            <PropertyResults
              properties={properties}
              basePath={basePath}
              allowFavorite={allowFavorite}
              compact
            />
            <Pagination meta={meta} pageHref={pageHref} label="Property" />
          </section>
        </div>
      ) : (
        <>
          <PropertyResults
            properties={properties}
            basePath={basePath}
            allowFavorite={allowFavorite}
          />
          <Pagination meta={meta} pageHref={pageHref} label="Property" />
        </>
      )}
    </div>
  );
}

export function DiscoveryTabs({
  basePath,
  active,
}: {
  basePath: string;
  active: "home" | "videos";
}) {
  return (
    <nav
      className="mb-5 grid max-w-sm grid-cols-2 rounded-xl bg-white p-1.5 shadow-sm"
      aria-label="Discovery type"
    >
      <Link
        href={`${basePath}/search`}
        className={`rounded-lg px-4 py-2.5 text-center text-sm font-bold ${active === "home" ? "bg-[#18222c] text-white" : "bg-[#f0f2f4] text-[#566674]"}`}
      >
        Home
      </Link>
      <Link
        href={`${basePath}/videos`}
        className={`rounded-lg px-4 py-2.5 text-center text-sm font-bold ${active === "videos" ? "bg-[#18222c] text-white" : "bg-[#f0f2f4] text-[#566674]"}`}
      >
        Videos
      </Link>
    </nav>
  );
}

export function ViewToggle({
  listHref,
  mapHref,
  view,
}: {
  listHref: string;
  mapHref: string;
  view: "list" | "map";
}) {
  return (
    <nav
      className="grid grid-cols-2 rounded-xl bg-white/10 p-1"
      aria-label="Result view"
    >
      <Link
        href={listHref}
        className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold ${view === "list" ? "bg-white text-[#18222c]" : "text-white/75"}`}
      >
        <Grid3X3 className="size-4" /> List View
      </Link>
      <Link
        href={mapHref}
        className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold ${view === "map" ? "bg-white text-[#18222c]" : "text-white/75"}`}
      >
        <Map className="size-4" /> Map View
      </Link>
    </nav>
  );
}

function PropertyResults({
  properties,
  basePath,
  allowFavorite,
  compact = false,
}: {
  properties: PropertyItem[];
  basePath: string;
  allowFavorite: boolean;
  compact?: boolean;
}) {
  if (!properties.length) return <EmptyProperties />;
  return (
    <div
      className={
        compact ? "grid gap-4" : "grid gap-5 md:grid-cols-2 xl:grid-cols-3"
      }
    >
      {properties.map((property) => (
        <PropertyCard
          key={property.id}
          property={property}
          basePath={basePath}
          allowFavorite={allowFavorite}
        />
      ))}
    </div>
  );
}

function EmptyProperties() {
  return (
    <div className="grid min-h-72 place-items-center rounded-3xl border border-dashed border-[#ccd5dc] bg-white text-center">
      <div>
        <SearchX className="mx-auto size-9 text-[#84919d]" />
        <h3 className="mt-3 font-bold">No matching properties</h3>
        <p className="mt-1 text-sm text-[#75828e]">
          Try removing a filter or widening the map.
        </p>
      </div>
    </div>
  );
}

function Pagination({
  meta,
  pageHref,
  label,
}: {
  meta: ListResponse<unknown>["data"]["meta"];
  pageHref: (page: number) => string;
  label: string;
}) {
  if (meta.last_page <= 1) return null;
  return (
    <nav
      className="mt-7 flex items-center justify-center gap-3"
      aria-label={`${label} pagination`}
    >
      {meta.current_page > 1 ? (
        <Link
          className="pagination-link"
          href={pageHref(meta.current_page - 1)}
        >
          Previous
        </Link>
      ) : null}
      <span className="text-sm text-[#75828e]">
        Page {meta.current_page} of {meta.last_page}
      </span>
      {meta.current_page < meta.last_page ? (
        <Link
          className="pagination-link"
          href={pageHref(meta.current_page + 1)}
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

function hiddenInputs(params: PropertySearchParams, excluded: string[]) {
  return Object.entries(params).map(([key, raw]) => {
    if (excluded.includes(key)) return null;
    const value = Array.isArray(raw) ? raw[0] : raw;
    return value ? (
      <input key={key} type="hidden" name={key} value={value} />
    ) : null;
  });
}

function compactMoney(value: number) {
  if (value >= 1_000_000)
    return `$${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)}M`;
  if (value >= 1_000) return `$${Math.round(value / 1_000)}K`;
  return money.format(value);
}
