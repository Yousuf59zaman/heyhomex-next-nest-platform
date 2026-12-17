"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, ImageIcon, Video, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { AgentProfileVideo } from "@/types/workspace";

export function AgentPhotoGallery({
  agentName,
  pictures,
}: {
  agentName: string;
  pictures: string[];
}) {
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  useEffect(() => {
    if (previewIndex === null) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewIndex(null);
      if (event.key === "ArrowLeft") {
        setPreviewIndex((current) =>
          current === null ? null : Math.max(0, current - 1),
        );
      }
      if (event.key === "ArrowRight") {
        setPreviewIndex((current) =>
          current === null ? null : Math.min(pictures.length - 1, current + 1),
        );
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [pictures.length, previewIndex]);

  return (
    <>
      {pictures.length ? (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {pictures.map((picture, index) => (
            <button
              key={`${picture}-${index}`}
              type="button"
              onClick={() => setPreviewIndex(index)}
              className="relative aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-xl border border-[#e9e5e0] bg-[#f4f4f4] sm:w-32"
              aria-label={`Open ${agentName} profile photo ${index + 1}`}
            >
              <Image
                src={picture}
                alt={`${agentName} profile photo ${index + 1}`}
                fill
                sizes="128px"
                className="object-cover transition duration-300 hover:scale-105"
              />
            </button>
          ))}
        </div>
      ) : null}

      {previewIndex !== null ? (
        <div
          className="fixed inset-0 z-[75] grid place-items-center bg-black/80 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target) setPreviewIndex(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`${agentName} image preview`}
            className="relative h-[min(80vh,760px)] w-full max-w-4xl"
          >
            <Image
              src={pictures[previewIndex]}
              alt={`${agentName} profile photo ${previewIndex + 1}`}
              fill
              sizes="100vw"
              className="rounded-2xl object-contain"
              priority
            />
            <button
              type="button"
              onClick={() => setPreviewIndex(null)}
              className="absolute right-2 top-2 z-10 grid size-10 place-items-center rounded-full bg-black/70 text-white"
              aria-label="Close image preview"
            >
              <X className="size-5" />
            </button>
            {previewIndex > 0 ? (
              <button
                type="button"
                onClick={() => setPreviewIndex(previewIndex - 1)}
                className="absolute left-2 top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/70 text-white"
                aria-label="Previous image"
              >
                <ChevronLeft className="size-6" />
              </button>
            ) : null}
            {previewIndex < pictures.length - 1 ? (
              <button
                type="button"
                onClick={() => setPreviewIndex(previewIndex + 1)}
                className="absolute right-2 top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/70 text-white"
                aria-label="Next image"
              >
                <ChevronRight className="size-6" />
              </button>
            ) : null}
            <span className="absolute bottom-3 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/70 px-3 py-1.5 text-xs text-white">
              <ImageIcon className="size-3.5" /> {previewIndex + 1} /{" "}
              {pictures.length}
            </span>
          </section>
        </div>
      ) : null}
    </>
  );
}

export function AgentVideoGallery({ videos }: { videos: AgentProfileVideo[] }) {
  return (
    <section className="rounded-2xl border border-[#e0dfdc] bg-white p-4 sm:p-5">
      <h2 className="text-2xl font-semibold text-[#121a22]">
        Videos ({videos.length})
      </h2>
      {videos.length ? (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {videos.map((video) => (
            <figure
              key={video.id}
              className="overflow-hidden rounded-xl bg-black"
            >
              <video
                controls
                preload="metadata"
                poster={video.thumbnail ?? undefined}
                className="aspect-video w-full bg-black object-cover"
                aria-label={video.title}
              >
                <source src={video.url} />
                Your browser does not support video playback.
              </video>
              <figcaption className="flex items-center justify-between gap-3 bg-[#18222c] px-4 py-3 text-sm text-white">
                <span className="truncate font-semibold">{video.title}</span>
                {video.duration ? (
                  <span className="shrink-0 text-xs">{video.duration}</span>
                ) : null}
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <div className="mt-5 rounded-xl border border-dashed border-[#e3ddd7] bg-[#fcfbfa] py-12 text-center">
          <Video className="mx-auto size-12 text-[#c4cbd1]" />
          <p className="mt-3 text-sm text-[#74818d]">No profile videos yet</p>
        </div>
      )}
    </section>
  );
}
