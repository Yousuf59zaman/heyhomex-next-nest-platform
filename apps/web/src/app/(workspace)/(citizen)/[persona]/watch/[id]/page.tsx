import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { VideoFavoriteButton } from "@/components/videos/video-favorite-button";
import { VideoPlayer } from "@/components/videos/video-player";
import { ApiResponseError, serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type { VideoItem } from "@/types/property";

export default async function WatchPage({
  params,
}: {
  params: Promise<{ persona: string; id: string }>;
}) {
  const { persona, id } = await params;
  const token = await getSessionToken();
  const response = await serverApi<{ status: boolean; data: VideoItem }>(
    `/api/v1/member-videos/${id}`,
    {},
    token ?? undefined,
  ).catch((error: unknown) => {
    if (error instanceof ApiResponseError && error.status === 404) notFound();
    throw error;
  });
  const video = response.data;
  return (
    <div className="mx-auto max-w-5xl">
      <Link href={`/${persona}/videos`} className="back-link">
        <ArrowLeft className="size-4" /> Back to media library
      </Link>
      <div className="overflow-hidden rounded-3xl bg-[#10171e] shadow-xl">
        <VideoPlayer
          src={video.video_url}
          poster={video.video_image ?? undefined}
          title={video.title}
        />
      </div>
      <div className="mt-5 rounded-2xl border border-[#e1e6ea] bg-white p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="section-eyebrow">{video.channel.name}</p>
            <h1 className="mt-2 text-2xl font-bold">{video.title}</h1>
          </div>
          <VideoFavoriteButton videoId={video.id} initial={video.is_favorite} />
        </div>
        <p className="mt-3 text-sm leading-6 text-[#6f7d89]">
          {video.description}
        </p>
        {video.address ? (
          <p className="mt-4 text-sm font-semibold text-[#536470]">
            Location: {video.address}
          </p>
        ) : null}
        {video.tags.length ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {video.tags.map((tag) => (
              <span
                key={tag.id}
                className="rounded-full bg-[#eef2f4] px-3 py-1 text-xs font-bold text-[#5f6e79]"
              >
                #{tag.name}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
