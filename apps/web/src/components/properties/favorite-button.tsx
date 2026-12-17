"use client";

import { Heart } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function FavoriteButton({
  propertyId,
  initial = false,
  refreshOnChange = false,
}: {
  propertyId: string;
  initial?: boolean;
  refreshOnChange?: boolean;
}) {
  const router = useRouter();
  const [favorite, setFavorite] = useState(initial);
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    setBusy(true);
    const response = await fetch(
      `/api/backend/v1/favorite-properties/${propertyId}/toggle`,
      { method: "POST" },
    );
    if (response.ok) {
      const payload = (await response.json()) as {
        data: { is_favorite: boolean };
      };
      setFavorite(payload.data.is_favorite);
      if (refreshOnChange) router.refresh();
    }
    setBusy(false);
  };

  return (
    <button
      type="button"
      disabled={busy}
      onClick={toggle}
      className="grid size-9 place-items-center rounded-full bg-white/95 text-[#18222c] shadow-md hover:scale-105 disabled:opacity-60"
      aria-label={favorite ? "Remove saved property" : "Save property"}
    >
      <Heart
        className={`size-4 ${favorite ? "fill-[#ff6666] text-[#ff6666]" : ""}`}
      />
    </button>
  );
}
