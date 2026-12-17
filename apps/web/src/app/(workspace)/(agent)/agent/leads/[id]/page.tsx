import Link from "next/link";
import { ArrowLeft, CalendarDays, Home, Mail } from "lucide-react";
import { LeadStatusForm } from "@/components/workspace/lead-status-form";
import { serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type { LeadItem } from "@/types/workspace";

export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = await getSessionToken();
  const response = await serverApi<{ status: boolean; data: LeadItem }>(
    `/api/agent/v1/leads/${id}/show`,
    {},
    token ?? undefined,
  );
  const lead = response.data;
  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/agent/leads" className="back-link"><ArrowLeft className="size-4" /> Back to leads</Link>
      <section className="rounded-3xl border border-[#e1e6ea] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="section-eyebrow">Lead detail</p><h2 className="mt-2 text-3xl font-bold">{lead.subject}</h2></div><span className="status-badge">{lead.status.replaceAll("_", " ")}</span></div>
        <div className="mt-7 grid gap-4 sm:grid-cols-3"><Info icon={<Mail />} label="Client" value={lead.requester.name} detail={lead.requester.email} /><Info icon={<Home />} label="Property" value={lead.property?.name ?? "General inquiry"} detail={lead.source ?? "Web"} /><Info icon={<CalendarDays />} label="Tour" value={lead.scheduled_at ? new Date(lead.scheduled_at).toLocaleDateString() : "Not scheduled"} detail={`Created ${new Date(lead.created_at).toLocaleDateString()}`} /></div>
        <div className="mt-6 rounded-2xl border border-[#e8ecef] p-5"><p className="section-eyebrow">Client message</p><p className="mt-2 text-sm leading-7 text-[#667481]">{lead.message || "No additional message was provided."}</p></div>
        <div className="mt-6"><LeadStatusForm leadId={lead.id} initial={lead.status} /></div>
      </section>
    </div>
  );
}

function Info({ icon, label, value, detail }: { icon: React.ReactNode; label: string; value: string; detail: string }) {
  return <div className="rounded-2xl bg-[#f4f6f7] p-4"><span className="text-[#587087]">{icon}</span><p className="mt-3 text-xs uppercase tracking-[0.14em] text-[#8a96a1]">{label}</p><p className="mt-1 font-bold">{value}</p><p className="mt-1 truncate text-xs text-[#74818d]">{detail}</p></div>;
}
