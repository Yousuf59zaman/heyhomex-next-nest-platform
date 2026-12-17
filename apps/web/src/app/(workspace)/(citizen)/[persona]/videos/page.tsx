import { VideoDiscovery } from "@/components/workspace/video-discovery";
import type { PropertySearchParams } from "@/components/workspace/property-search";

export default async function VideosPage({
  params,
  searchParams,
}: {
  params: Promise<{ persona: string }>;
  searchParams: Promise<PropertySearchParams>;
}) {
  const { persona } = await params;
  return (
    <VideoDiscovery basePath={`/${persona}`} searchParams={searchParams} />
  );
}
