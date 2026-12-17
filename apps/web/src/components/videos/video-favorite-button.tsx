"use client";

import { Heart, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function VideoFavoriteButton({
  videoId,
  initial = false,
  refreshOnChange = false,
}: {
  videoId: string;
  initial?: boolean;
  refreshOnChange?: boolean;
}) {
  const router = useRouter();
  const [favorite, setFavorite] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const toggle = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/backend/v1/favorite-videos/${videoId}/toggle`,
        {
          method: "POST",
        },
      );
      const payload = (await response.json()) as {
        status: boolean;
        message?: string | string[];
        data?: { is_favorite: boolean };
      };
      if (!response.ok || !payload.data) {
        throw new Error(
          Array.isArray(payload.message)
            ? payload.message.join(" ")
            : (payload.message ?? "Favorite could not be updated."),
        );
      }
      setFavorite(payload.data.is_favorite);
      if (refreshOnChange) router.refresh();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Favorite could not be updated.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="relative">
      <button
        type="button"
        disabled={busy}
        onClick={() => void toggle()}
        className="grid size-9 place-items-center rounded-full bg-white/95 text-[#18222c] shadow-md transition hover:scale-105 disabled:opacity-60"
        aria-label={favorite ? "Remove saved video" : "Save video"}
      >
        {busy ? (
          <LoaderCircle className="size-4 animate-spin" />
        ) : (
          <Heart
            className={`size-4 ${favorite ? "fill-[#ff6666] text-[#ff6666]" : ""}`}
          />
        )}
      </button>
      {error ? (
        <span
          role="alert"
          className="absolute right-0 top-11 z-30 w-56 rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white shadow-xl"
        >
          {error}
        </span>
      ) : null}
    </span>
  );
}
