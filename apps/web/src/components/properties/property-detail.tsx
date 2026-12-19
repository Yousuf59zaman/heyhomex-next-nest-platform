import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Bath, BedDouble, MapPin, Maximize2 } from "lucide-react";
import { FavoriteButton } from "./favorite-button";
import type { PropertyItem } from "@/types/property";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const statusBadgeStyles: Record<
  NonNullable<PropertyItem["status"]>,
  { label: string; className: string }
> = {
  PUBLISHED: { label: "Published", className: "bg-[#e7f7f3] text-[#0f766e]" },
  PENDING_REVIEW: {
    label: "Pending review",
    className: "bg-[#fef3c7] text-[#b45309]",
  },
  DRAFT: { label: "Draft", className: "bg-[#eef2f6] text-[#475569]" },
  ARCHIVED: { label: "Archived", className: "bg-[#f1f5f9] text-[#64748b]" },
};

export function PropertyDetail({
  property,
  basePath,
  backHref,
  agentsHref,
  reportHref,
  allowFavorite = true,
  showStatus = false,
}: {
  property: PropertyItem;
  basePath: string;
  backHref?: string;
  agentsHref?: string;
  reportHref?: string;
  allowFavorite?: boolean;
  showStatus?: boolean;
}) {
  const galleryImages = property.other_images ?? [];
  const statusBadge =
    showStatus && property.status ? statusBadgeStyles[property.status] : null;

  return (
    <div className="mx-auto max-w-6xl">
      <Link href={backHref ?? `${basePath}/search`} className="back-link">
        <ArrowLeft className="size-4" /> Back to property search
      </Link>
      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div className="flex flex-col gap-3">
          <div className="relative min-h-[360px] overflow-hidden rounded-3xl bg-[#e1e7eb] lg:min-h-[460px]">
            {property.image_url ? (
              <Image
                src={property.image_url}
                alt={property.name}
                fill
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="object-cover"
                priority
              />
            ) : null}
            {allowFavorite ? (
              <span className="absolute right-4 top-4">
                <FavoriteButton
                  propertyId={property.id}
                  initial={property.is_favorite}
                />
              </span>
            ) : null}
          </div>
          {galleryImages.length ? (
            <div className="grid grid-cols-3 gap-3">
              {galleryImages.slice(0, 3).map((url, index) => (
                <div
                  key={`${url}-${index}`}
                  className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-[#e1e7eb]"
                >
                  <Image
                    src={url}
                    alt={`${property.name} interior ${index + 1}`}
                    fill
                    sizes="(max-width: 1024px) 33vw, 19vw"
                    className="object-cover"
                  />
                </div>
              ))}
            </div>
          ) : null}
        </div>
        <div className="rounded-3xl border border-[#e1e6ea] bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#edf1f4] px-3 py-1 text-xs font-bold">
              {property.listing_type === "SALE" ? "For sale" : "For rent"}
            </span>
            {statusBadge ? (
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${statusBadge.className}`}
              >
                {statusBadge.label}
              </span>
            ) : null}
          </div>
          <h2 className="mt-5 text-3xl font-bold">{property.name}</h2>
          <p className="mt-2 flex items-center gap-2 text-sm text-[#70808c]">
            <MapPin className="size-4" /> {property.address}, {property.city},{" "}
            {property.state}
          </p>
          <p className="mt-6 text-3xl font-bold">
            {money.format(property.price)}
            {property.listing_type === "RENT" ? (
              <span className="text-base font-medium text-[#70808c]">/mo</span>
            ) : null}
          </p>
          <div className="mt-6 grid grid-cols-3 gap-2 rounded-2xl bg-[#f3f5f6] p-4 text-center">
            <Metric icon={<BedDouble />} value={`${property.beds} beds`} />
            <Metric icon={<Bath />} value={`${property.baths} baths`} />
            <Metric icon={<Maximize2 />} value={`${property.square_feet.toLocaleString()} ft²`} />
          </div>
          <h3 className="mt-7 font-bold">About this home</h3>
          <p className="mt-2 text-sm leading-7 text-[#697783]">{property.description}</p>
          <div className="mt-7 flex items-center gap-3.5 rounded-2xl border border-[#e3e8ec] p-4">
            {property.agent.avatar_url ? (
              <div className="relative size-12 shrink-0 overflow-hidden rounded-full bg-[#edf1f4]">
                <Image
                  src={property.agent.avatar_url}
                  alt={property.agent.name}
                  fill
                  sizes="48px"
                  className="object-cover"
                />
              </div>
            ) : null}
            <div className="min-w-0">
              <p className="section-eyebrow">Listed by</p>
              <p className="mt-0.5 truncate font-bold">{property.agent.name}</p>
              <Link
                href={agentsHref ?? `${basePath}/agents`}
                className="mt-1 inline-block text-sm font-bold text-[#3e5f7b]"
              >
                View agent profile
              </Link>
            </div>
          </div>
          {reportHref ? (
            <Link
              href={reportHref}
              className="mt-4 block rounded-xl bg-[#18222c] px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-[#263847]"
            >
              Generate lifestyle fit report
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Metric({ icon, value }: { icon: React.ReactNode; value: string }) {
  return <div>{icon}<p className="mt-1 text-sm font-bold">{value}</p></div>;
}
