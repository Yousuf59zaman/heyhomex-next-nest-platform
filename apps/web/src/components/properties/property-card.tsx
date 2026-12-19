import Image from "next/image";
import Link from "next/link";
import { BedDouble, Bath, Maximize2, MapPin } from "lucide-react";
import { FavoriteButton } from "./favorite-button";
import type { PropertyItem } from "@/types/property";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const statusStyles: Record<
  NonNullable<PropertyItem["status"]>,
  { label: string; className: string }
> = {
  PUBLISHED: {
    label: "Published",
    className: "bg-[#0f766e]/95 text-white",
  },
  PENDING_REVIEW: {
    label: "Pending review",
    className: "bg-[#b45309]/95 text-white",
  },
  DRAFT: {
    label: "Draft",
    className: "bg-[#475569]/95 text-white",
  },
  ARCHIVED: {
    label: "Archived",
    className: "bg-[#334155]/95 text-white",
  },
};

export function PropertyCard({
  property,
  basePath,
  allowFavorite = true,
  refreshOnFavoriteChange = false,
  showStatus = false,
}: {
  property: PropertyItem;
  basePath: string;
  allowFavorite?: boolean;
  refreshOnFavoriteChange?: boolean;
  showStatus?: boolean;
}) {
  const statusBadge =
    showStatus && property.status ? statusStyles[property.status] : null;
  return (
    <article className="group overflow-hidden rounded-2xl border border-[#e1e6ea] bg-white shadow-[0_6px_24px_rgba(18,26,34,0.06)] transition hover:-translate-y-1 hover:shadow-[0_14px_34px_rgba(18,26,34,0.12)]">
      <div className="relative aspect-[16/10] overflow-hidden bg-[#e8edf1]">
        {property.image_url ? (
          <Image
            src={property.image_url}
            alt={property.name}
            fill
            className="object-cover transition duration-500 group-hover:scale-105"
            sizes="(max-width: 768px) 100vw, 33vw"
          />
        ) : null}
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-[#18222c]/90 px-3 py-1 text-[11px] font-bold text-white backdrop-blur">
            {property.listing_type === "SALE" ? "For sale" : "For rent"}
          </span>
          {statusBadge ? (
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-bold backdrop-blur ${statusBadge.className}`}
            >
              {statusBadge.label}
            </span>
          ) : null}
        </div>
        {allowFavorite ? (
          <span className="absolute right-3 top-3">
            <FavoriteButton
              propertyId={property.id}
              initial={property.is_favorite}
              refreshOnChange={refreshOnFavoriteChange}
            />
          </span>
        ) : null}
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-[#18222c]">
              {property.name}
            </h3>
            <p className="mt-1 flex items-center gap-1 truncate text-xs text-[#778491]">
              <MapPin className="size-3.5" /> {property.address},{" "}
              {property.city}
            </p>
          </div>
          <p className="shrink-0 text-sm font-bold text-[#18222c]">
            {money.format(property.price)}
            {property.listing_type === "RENT" ? (
              <span className="text-xs font-medium text-[#778491]">/mo</span>
            ) : null}
          </p>
        </div>
        <div className="mt-4 flex items-center gap-4 border-t border-[#edf0f2] pt-3 text-xs text-[#667482]">
          <span className="flex items-center gap-1">
            <BedDouble className="size-4" /> {property.beds} beds
          </span>
          <span className="flex items-center gap-1">
            <Bath className="size-4" /> {property.baths} baths
          </span>
          <span className="flex items-center gap-1">
            <Maximize2 className="size-4" />{" "}
            {property.square_feet.toLocaleString()} ft²
          </span>
        </div>
        <Link
          href={`${basePath}/property/${property.slug}`}
          className="mt-4 block rounded-xl bg-[#f0f3f5] px-4 py-2.5 text-center text-sm font-bold text-[#18222c] hover:bg-[#18222c] hover:text-white"
        >
          View property
        </Link>
      </div>
    </article>
  );
}
