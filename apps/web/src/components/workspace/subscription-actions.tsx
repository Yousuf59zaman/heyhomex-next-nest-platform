"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SubscriptionActions({
  planId,
  active,
}: {
  planId?: string;
  active: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const action = async () => {
    setBusy(true);
    setMessage("");
    const response = await fetch(
      `/api/backend/v1/subscriptions/${active ? "unsubscribe" : "subscribe"}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: active ? "{}" : JSON.stringify({ plan_id: planId }),
      },
    );
    setMessage(
      response.ok
        ? active
          ? "Cancellation is scheduled for the period end."
          : "Reviewer subscription activated."
        : "Unable to change the subscription.",
    );
    setBusy(false);
    if (response.ok) router.refresh();
  };
  return (
    <div>
      <button
        type="button"
        onClick={action}
        disabled={busy || (!active && !planId)}
        className={`w-full rounded-xl px-5 py-3 text-sm font-bold disabled:opacity-60 ${active ? "border border-red-200 bg-red-50 text-red-700" : "bg-[#18222c] text-white"}`}
      >
        {busy ? "Updating…" : active ? "Cancel at period end" : "Activate reviewer plan"}
      </button>
      {message ? <p className="mt-2 text-xs text-[#697885]" role="status">{message}</p> : null}
    </div>
  );
}
