import Link from "next/link";
import { serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type { LeadListResponse } from "@/types/workspace";

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ status?: string; search?: string }> }) {
  const params = await searchParams;
  const query = new URLSearchParams({ page: "1", length: "30" });
  if (params.status) query.set("status", params.status);
  if (params.search) query.set("search", params.search);
  const token = await getSessionToken();
  const response = await serverApi<LeadListResponse>(`/api/agent/v1/leads/list?${query}`, {}, token ?? undefined);
  return (
    <div className="mx-auto max-w-[1500px]">
      <div className="mb-6"><p className="section-eyebrow">Sales pipeline</p><h2 className="mt-1 text-3xl font-bold">Leads</h2></div>
      <form className="mb-5 grid gap-3 rounded-2xl border border-[#e1e6ea] bg-white p-4 sm:grid-cols-[1fr_220px_auto]">
        <input name="search" defaultValue={params.search} placeholder="Search client or inquiry" className="filter-control border border-[#dce3e8]" />
        <select name="status" defaultValue={params.status} className="filter-control border border-[#dce3e8]"><option value="">All statuses</option><option>NEW</option><option>CONTACTED</option><option>QUALIFIED</option><option>TOUR_SCHEDULED</option><option>CLOSED_WON</option><option>CLOSED_LOST</option></select>
        <button className="rounded-xl bg-[#18222c] px-5 py-3 text-sm font-bold text-white">Apply filters</button>
      </form>
      <div className="overflow-x-auto rounded-3xl border border-[#e1e6ea] bg-white p-5"><table className="data-table"><thead><tr><th>Client</th><th>Inquiry</th><th>Property</th><th>Status</th><th>Next step</th></tr></thead><tbody>{response.data.data.map((lead) => <tr key={lead.id}><td>{lead.requester.name}<span className="block text-xs text-[#82909c]">{lead.requester.email}</span></td><td>{lead.subject}</td><td>{lead.property?.name ?? "General"}</td><td><span className="status-badge">{lead.status.replaceAll("_", " ")}</span></td><td><Link href={`/agent/leads/${lead.id}`} className="font-bold text-[#365b79] hover:underline">Open lead</Link></td></tr>)}</tbody></table>{response.data.data.length === 0 ? <p className="py-12 text-center text-sm text-[#74818d]">No leads match these filters.</p> : null}</div>
    </div>
  );
}
