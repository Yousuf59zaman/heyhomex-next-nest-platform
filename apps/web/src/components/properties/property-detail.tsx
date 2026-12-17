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

export function PropertyDetail({
  property,
  basePath,
  backHref,
  agentsHref,
  reportHref,
  allowFavorite = true,
}: {
  property: PropertyItem;
  basePath: string;
  backHref?: string;
  agentsHref?: string;
  reportHref?: string;
  allowFavorite?: boolean;
}) {
  return (
    <div className="mx-auto max-w-6xl">
      <Link href={backHref ?? `${basePath}/search`} className="back-link">
        <ArrowLeft className="size-4" /> Back to property search
      </Link>
      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div className="relative min-h-[360px] overflow-hidden rounded-3xl bg-[#e1e7eb] lg:min-h-[560px]">
          {property.image_url ? (
            <Image src={property.image_url} alt={property.name} fill sizes="(max-width: 1024px) 100vw, 58vw" className="object-cover" priority />
          ) : null}
          {allowFavorite ? (
            <span className="absolute right-4 top-4">
              <FavoriteButton propertyId={property.id} />
            </span>
          ) : null}
        </div>
        <div className="rounded-3xl border border-[#e1e6ea] bg-white p-6 sm:p-8">
          <span className="rounded-full bg-[#edf1f4] px-3 py-1 text-xs font-bold">
            {property.listing_type === "SALE" ? "For sale" : "For rent"}
          </span>
          <h2 className="mt-5 text-3xl font-bold">{property.name}</h2>
          <p className="mt-2 flex items-center gap-2 text-sm text-[#70808c]">
            <MapPin className="size-4" /> {property.address}, {property.city}, {property.state}
          </p>
          <p className="mt-6 text-3xl font-bold">{money.format(property.price)}</p>
          <div className="mt-6 grid grid-cols-3 gap-2 rounded-2xl bg-[#f3f5f6] p-4 text-center">
            <Metric icon={<BedDouble />} value={`${property.beds} beds`} />
            <Metric icon={<Bath />} value={`${property.baths} baths`} />
            <Metric icon={<Maximize2 />} value={`${property.square_feet.toLocaleString()} ft²`} />
          </div>
          <h3 className="mt-7 font-bold">About this home</h3>
          <p className="mt-2 text-sm leading-7 text-[#697783]">{property.description}</p>
          <div className="mt-7 rounded-2xl border border-[#e3e8ec] p-4">
            <p className="section-eyebrow">Listed by</p>
            <p className="mt-1 font-bold">{property.agent.name}</p>
            <Link href={agentsHref ?? `${basePath}/agents`} className="mt-3 inline-block text-sm font-bold text-[#3e5f7b]">
              View agent profile
            </Link>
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
