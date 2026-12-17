import Link from "next/link";
import { ArrowRight, CalendarCheck, CircleDollarSign, Target, Users } from "lucide-react";
import { serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type { LeadDashboardResponse } from "@/types/workspace";

export async function AgentDashboard() {
  const token = await getSessionToken();
  const response = await serverApi<LeadDashboardResponse>(
    "/api/agent/v1/leads/dashboard",
    {},
    token ?? undefined,
  );
  const data = response.data;
  const metrics = [
    { label: "Total leads", value: data.total_leads, icon: Users, tone: "bg-[#eef4ff] text-[#4a75cb]" },
    { label: "New leads", value: data.new_leads, icon: Target, tone: "bg-[#fff3e9] text-[#c66f2d]" },
    { label: "Scheduled tours", value: data.scheduled_tours, icon: CalendarCheck, tone: "bg-[#eef9f1] text-[#3b8b55]" },
    { label: "Closed won", value: data.closed_won, icon: CircleDollarSign, tone: "bg-[#f3efff] text-[#7657bd]" },
  ];
  return (
    <div className="mx-auto max-w-[1500px] space-y-7">
      <section className="rounded-3xl bg-gradient-to-br from-[#203142] to-[#101a23] px-6 py-8 text-white sm:px-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9ab0c4]">Lead command center</p>
        <h2 className="mt-2 text-3xl font-bold">Stay close to every opportunity</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-white/65">Review new inquiries, keep tours moving, and maintain a clear next action for every client.</p>
      </section>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, icon: Icon, tone }) => <div key={label} className="rounded-2xl border border-[#e1e6ea] bg-white p-5 shadow-sm"><span className={`grid size-11 place-items-center rounded-xl ${tone}`}><Icon className="size-5" /></span><p className="mt-5 text-3xl font-bold">{value}</p><p className="mt-1 text-sm text-[#76838f]">{label}</p></div>)}
      </section>
      <section className="rounded-3xl border border-[#e1e6ea] bg-white p-5 sm:p-6">
        <div className="flex items-end justify-between gap-4"><div><p className="section-eyebrow">Pipeline activity</p><h2 className="mt-1 text-2xl font-bold">Recent leads</h2></div><Link href="/agent/leads" className="back-link mb-0">View all <ArrowRight className="size-4" /></Link></div>
        <div className="mt-5 overflow-x-auto"><table className="data-table"><thead><tr><th>Client</th><th>Inquiry</th><th>Property</th><th>Status</th><th>Created</th></tr></thead><tbody>{data.recent_leads.map((lead) => <tr key={lead.id}><td><Link className="font-bold hover:underline" href={`/agent/leads/${lead.id}`}>{lead.requester.name}</Link><span className="block text-xs text-[#82909c]">{lead.requester.email}</span></td><td>{lead.subject}</td><td>{lead.property?.name ?? "General inquiry"}</td><td><span className="status-badge">{lead.status.replaceAll("_", " ")}</span></td><td>{new Date(lead.created_at).toLocaleDateString()}</td></tr>)}</tbody></table>{data.recent_leads.length === 0 ? <p className="py-12 text-center text-sm text-[#76838f]">No leads have arrived yet.</p> : null}</div>
      </section>
    </div>
  );
}
