import Link from "next/link";
import { PropertyCard } from "@/components/properties/property-card";
import { serverApi } from "@/lib/api/server";
import { getSessionToken, requireSession } from "@/lib/auth/session";
import type { ListResponse, PropertyItem } from "@/types/property";

type StatusFilter = "ALL" | "PUBLISHED" | "PENDING_REVIEW" | "DRAFT";

const statusTabs: Array<{ key: StatusFilter; label: string }> = [
  { key: "ALL", label: "All listings" },
  { key: "PUBLISHED", label: "Published" },
  { key: "PENDING_REVIEW", label: "Pending review" },
  { key: "DRAFT", label: "Drafts" },
];

const parseStatus = (value: string | string[] | undefined): StatusFilter => {
  const raw = (Array.isArray(value) ? value[0] : value)?.toUpperCase();
  if (raw === "PUBLISHED" || raw === "PENDING_REVIEW" || raw === "DRAFT") {
    return raw;
  }
  return "ALL";
};

export default async function AgentListingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [user, token, params] = await Promise.all([
    requireSession(),
    getSessionToken(),
    searchParams,
  ]);
  const activeStatus = parseStatus(params.status);
  const response = await serverApi<ListResponse<PropertyItem>>(
    `/api/v1/agent/${user.id}/properties?page=1&length=30`,
    {},
    token ?? undefined,
  );
  const allListings = response.data.data;
  const visibleListings =
    activeStatus === "ALL"
      ? allListings
      : allListings.filter((item) => item.status === activeStatus);

  const countFor = (key: StatusFilter) =>
    key === "ALL"
      ? allListings.length
      : allListings.filter((item) => item.status === key).length;

  return (
    <div className="mx-auto max-w-[1500px] space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="section-eyebrow">Inventory</p>
          <h2 className="mt-1 text-3xl font-bold">My listings</h2>
        </div>
        <nav
          aria-label="Listing status filter"
          className="flex flex-wrap gap-1.5 rounded-xl bg-[#f0f2f4] p-1.5"
        >
          {statusTabs.map((tab) => {
            const selected = activeStatus === tab.key;
            const href =
              tab.key === "ALL"
                ? "/agent/listings"
                : `/agent/listings?status=${tab.key}`;
            return (
              <Link
                key={tab.key}
                href={href}
                aria-current={selected ? "page" : undefined}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                  selected
                    ? "bg-[#18222c] text-white"
                    : "text-[#394b5b] hover:bg-white/70"
                }`}
              >
                {tab.label} ({countFor(tab.key)})
              </Link>
            );
          })}
        </nav>
      </div>

      {visibleListings.length ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visibleListings.map((property) => (
            <PropertyCard
              key={property.id}
              property={property}
              basePath="/agent"
              allowFavorite={false}
              showStatus
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#ccd5dc] bg-white px-6 py-12 text-center text-sm text-[#73808c]">
          No {activeStatus === "ALL" ? "" : activeStatus.toLowerCase().replace("_", " ")} listings found.
        </div>
      )}
    </div>
  );
}
