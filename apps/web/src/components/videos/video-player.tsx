"use client";

import Hls from "hls.js";
import { AlertTriangle, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function VideoPlayer({
  src,
  poster,
  title,
}: {
  src: string;
  poster?: string;
  title: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    setLoading(true);
    setError("");
    let hls: Hls | null = null;
    const ready = () => setLoading(false);
    const failed = () => {
      setLoading(false);
      setError("This video stream is temporarily unavailable.");
    };
    video.addEventListener("canplay", ready);
    video.addEventListener("error", failed);

    if (src.toLowerCase().includes(".m3u8")) {
      if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = src;
      } else if (Hls.isSupported()) {
        hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
          backBufferLength: 60,
        });
        hls.loadSource(src);
        hls.attachMedia(video);
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (!data.fatal) return;
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) hls?.startLoad();
          else if (data.type === Hls.ErrorTypes.MEDIA_ERROR)
            hls?.recoverMediaError();
          else failed();
        });
      } else {
        failed();
      }
    } else {
      video.src = src;
    }

    return () => {
      video.removeEventListener("canplay", ready);
      video.removeEventListener("error", failed);
      hls?.destroy();
      video.removeAttribute("src");
      video.load();
    };
  }, [src]);

  return (
    <div className="relative aspect-video w-full bg-[#070b0f]">
      <video
        ref={videoRef}
        poster={poster}
        controls
        playsInline
        preload="metadata"
        aria-label={title}
        className="size-full object-contain"
      />
      {loading ? (
        <span className="pointer-events-none absolute inset-0 grid place-items-center bg-black/25 text-white">
          <span className="text-center text-sm font-semibold">
            <LoaderCircle className="mx-auto size-7 animate-spin" />
            <span className="mt-2 block">Preparing adaptive stream…</span>
          </span>
        </span>
      ) : null}
      {error ? (
        <span
          role="alert"
          className="absolute inset-x-4 bottom-4 flex items-center gap-3 rounded-xl bg-red-950/90 px-4 py-3 text-sm font-semibold text-white backdrop-blur"
        >
          <AlertTriangle className="size-5 shrink-0" /> {error}
        </span>
      ) : null}
    </div>
  );
}
