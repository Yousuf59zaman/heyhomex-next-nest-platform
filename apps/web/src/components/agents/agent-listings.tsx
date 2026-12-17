"use client";

import { Building2 } from "lucide-react";
import { useState } from "react";
import { PropertyCard } from "@/components/properties/property-card";
import type { PropertyItem } from "@/types/property";

export function AgentListings({
  properties,
  basePath,
  allowFavorite = true,
}: {
  properties: PropertyItem[];
  basePath: string;
  allowFavorite?: boolean;
}) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? properties : properties.slice(0, 4);

  return (
    <section className="rounded-2xl border border-[#e0dfdc] bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold text-[#121a22]">
          Listings ({properties.length})
        </h2>
        {properties.length > 4 ? (
          <button
            type="button"
            onClick={() => setShowAll((current) => !current)}
            className="text-sm font-bold text-[#ff6666] hover:underline"
          >
            {showAll ? "Show less listings" : "Show all listings"}
          </button>
        ) : null}
      </div>

      {visible.length ? (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {visible.map((property) => (
            <PropertyCard
              key={property.id}
              property={property}
              basePath={basePath}
              allowFavorite={allowFavorite}
            />
          ))}
        </div>
      ) : (
        <div className="mt-5 rounded-xl border border-dashed border-[#e3ddd7] bg-[#fcfbfa] py-12 text-center">
          <Building2 className="mx-auto size-12 text-[#c4cbd1]" />
          <p className="mt-3 text-sm text-[#74818d]">
            No properties listed yet
          </p>
        </div>
      )}
    </section>
  );
}
