import Image from "next/image";
import Link from "next/link";
import { PlayCircle } from "lucide-react";
import { VideoFavoriteButton } from "@/components/videos/video-favorite-button";
import type { VideoItem } from "@/types/property";

export function VideoGrid({
  videos,
  basePath,
  refreshOnFavoriteChange = false,
}: {
  videos: VideoItem[];
  basePath: string;
  refreshOnFavoriteChange?: boolean;
}) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {videos.map((video) => (
        <article
          key={video.id}
          className="group overflow-hidden rounded-2xl border border-[#e1e6ea] bg-white shadow-sm hover:shadow-lg"
        >
          <div className="relative aspect-video bg-[#dfe5e9]">
            <Link
              href={`${basePath}/watch/${video.id}`}
              className="absolute inset-0"
            >
              {video.video_image ? (
                <Image
                  src={video.video_image}
                  alt={video.title}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
              ) : null}
              <span className="absolute inset-0 grid place-items-center bg-black/10 group-hover:bg-black/25">
                <PlayCircle className="size-12 text-white drop-shadow" />
              </span>
            </Link>
            <span className="absolute right-3 top-3 z-10">
              <VideoFavoriteButton
                videoId={video.id}
                initial={video.is_favorite}
                refreshOnChange={refreshOnFavoriteChange}
              />
            </span>
            <span className="absolute bottom-3 right-3 rounded bg-black/75 px-2 py-1 text-xs text-white">
              {video.duration}
            </span>
          </div>
          <div className="p-4">
            <Link
              href={`${basePath}/watch/${video.id}`}
              className="font-bold hover:text-[#d85050]"
            >
              {video.title}
            </Link>
            <p className="mt-1 text-sm text-[#76838f]">{video.channel.name}</p>
            {video.tags.length ? (
              <p className="mt-3 line-clamp-1 text-xs font-semibold text-[#8a96a0]">
                {video.tags.map(({ name }) => `#${name}`).join(" ")}
              </p>
            ) : null}
          </div>
        </article>
      ))}
    </div>
  );
}
