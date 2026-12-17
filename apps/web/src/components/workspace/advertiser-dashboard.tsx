import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Eye, Gauge, Megaphone, MousePointerClick } from "lucide-react";
import { serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type {
  AdvertisementDashboardResponse,
  AdvertisementListResponse,
} from "@/types/workspace";

export async function AdvertiserDashboard() {
  const token = await getSessionToken();
  const [metrics, campaigns] = await Promise.all([
    serverApi<AdvertisementDashboardResponse>(
      "/api/advertiser/advertisements/analytics/dashboard",
      {},
      token ?? undefined,
    ),
    serverApi<AdvertisementListResponse>(
      "/api/advertiser/advertisements/list?page=1&length=4",
      {},
      token ?? undefined,
    ),
  ]);
  const cards = [
    { label: "Campaigns", value: metrics.data.total_campaigns, icon: Megaphone },
    { label: "Impressions", value: metrics.data.impressions, icon: Eye },
    { label: "Clicks", value: metrics.data.clicks, icon: MousePointerClick },
    { label: "CTR", value: `${metrics.data.click_through_rate}%`, icon: Gauge },
  ];
  return (
    <div className="mx-auto max-w-[1500px] space-y-7">
      <section className="rounded-3xl bg-gradient-to-r from-[#18222c] to-[#31475a] px-6 py-8 text-white sm:px-8"><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#a9bac8]">Campaign performance</p><h2 className="mt-2 text-3xl font-bold">Reach the right HeyHomex audience</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-white/65">Track live placement activity, campaign status, and engagement from one focused dashboard.</p></section>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(({ label, value, icon: Icon }) => <div key={label} className="rounded-2xl border border-[#e1e6ea] bg-white p-5 shadow-sm"><span className="grid size-10 place-items-center rounded-xl bg-[#eef2f5]"><Icon className="size-5" /></span><p className="mt-4 text-3xl font-bold">{value}</p><p className="mt-1 text-sm text-[#75828e]">{label}</p></div>)}</section>
      <section><div className="mb-4 flex items-end justify-between"><div><p className="section-eyebrow">Recent campaigns</p><h2 className="mt-1 text-2xl font-bold">Campaign overview</h2></div><Link href="/advertisers/advertisements" className="back-link mb-0">View all <ArrowRight className="size-4" /></Link></div><div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">{campaigns.data.data.map((campaign) => <article key={campaign.id} className="overflow-hidden rounded-2xl border border-[#e1e6ea] bg-white shadow-sm"><div className="relative aspect-[16/9] bg-[#dfe5e9]"><Image src={campaign.image_url} alt={campaign.title} fill sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 25vw" className="object-cover" /></div><div className="p-4"><span className="status-badge">{campaign.status}</span><h3 className="mt-3 font-bold">{campaign.title}</h3><p className="mt-1 text-xs text-[#7b8792]">{campaign.placement.name}</p><div className="mt-4 flex items-center justify-between border-t border-[#edf0f2] pt-3 text-xs"><span>{campaign.total_events} events</span><span>${campaign.budget.toLocaleString()} budget</span></div></div></article>)}</div></section>
    </div>
  );
}
