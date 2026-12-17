import {
  PropertySearch,
  type PropertySearchParams,
} from "@/components/workspace/property-search";

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ persona: string }>;
  searchParams: Promise<PropertySearchParams>;
}) {
  const { persona } = await params;
  return (
    <PropertySearch basePath={`/${persona}`} searchParams={searchParams} />
  );
}
