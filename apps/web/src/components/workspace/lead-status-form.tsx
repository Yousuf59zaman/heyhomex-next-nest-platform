"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { LeadStatus } from "@/types/workspace";

const statuses: LeadStatus[] = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "TOUR_SCHEDULED",
  "CLOSED_WON",
  "CLOSED_LOST",
];

export function LeadStatusForm({ leadId, initial }: { leadId: string; initial: LeadStatus }) {
  const router = useRouter();
  const [status, setStatus] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const save = async () => {
    setBusy(true);
    setMessage("");
    const response = await fetch(`/api/backend/agent/v1/leads/${leadId}/update`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status }),
    });
    setMessage(response.ok ? "Lead status updated." : "Unable to update this lead.");
    setBusy(false);
    if (response.ok) router.refresh();
  };
  return (
    <div className="rounded-2xl bg-[#f3f5f6] p-4">
      <label className="text-xs font-bold uppercase tracking-[0.14em] text-[#7b8894]" htmlFor="lead-status">Pipeline status</label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <select id="lead-status" value={status} onChange={(event) => setStatus(event.target.value as LeadStatus)} className="filter-control flex-1 border border-[#dce3e8]">
          {statuses.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
        </select>
        <button type="button" onClick={save} disabled={busy} className="rounded-xl bg-[#18222c] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">{busy ? "Saving…" : "Update status"}</button>
      </div>
      {message ? <p className="mt-2 text-xs text-[#607180]" role="status">{message}</p> : null}
    </div>
  );
}
