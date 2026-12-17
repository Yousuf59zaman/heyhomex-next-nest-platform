import type { Metadata } from "next";
import {
  PropertySearch,
  type PropertySearchParams,
} from "@/components/workspace/property-search";

export const metadata: Metadata = { title: "Property Search" };

export default function PublicSearchPage({
  searchParams,
}: {
  searchParams: Promise<PropertySearchParams>;
}) {
  return <PropertySearch basePath="" searchParams={searchParams} allowFavorite={false} />;
}
