"use client";

import { CalendarClock, CircleDollarSign, Search, UsersRound } from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { AdminPageHeader } from "./admin-page-header";
import type { AdminSubscription, AdminSubscriptionListResponse } from "@/types/admin";

const badgeClass: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700",
  trialing: "bg-blue-50 text-blue-700",
  canceled: "bg-slate-100 text-slate-600",
  past_due: "bg-amber-50 text-amber-800",
  unpaid: "bg-red-50 text-red-700",
};

export function AdminSubscriptionsManager() {
  const [items, setItems] = useState<AdminSubscription[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    setMessage("");
    const query = new URLSearchParams({ page: String(page), length: "10" });
    if (search) query.set("search", search);
    try {
      const response = await fetch(`/api/backend/admin/subscriptions/list?${query}`);
      const payload = (await response.json()) as AdminSubscriptionListResponse & { message?: string };
      if (!response.ok) throw new Error(payload.message ?? "Subscriptions could not be loaded.");
      setItems(payload.data.data);
      setLastPage(payload.data.meta.last_page);
      setTotal(payload.data.meta.total);
    } catch (error) {
      setItems([]);
      setMessage(error instanceof Error ? error.message : "Subscriptions could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const summary = useMemo(() => ({
    active: items.filter((item) => ["active", "trialing"].includes(item.status)).length,
    ending: items.filter((item) => item.cancel_at_period_end).length,
    pageValue: items.reduce((totalValue, item) => totalValue + item.package.price, 0),
  }), [items]);

  const applySearch = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader eyebrow="Billing operations" title="Subscriptions" description="Review who subscribed, their assigned package, current lifecycle state, billing period, and scheduled cancellations." icon={CircleDollarSign} />

      <section className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-[#dfe4e8] bg-white p-5 shadow-sm"><span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><UsersRound className="size-5" /></span><p className="mt-4 text-xs font-bold uppercase tracking-[0.14em] text-[#7b8793]">Active on page</p><p className="mt-1 text-3xl font-bold">{summary.active}</p></article>
        <article className="rounded-2xl border border-[#dfe4e8] bg-white p-5 shadow-sm"><span className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-700"><CalendarClock className="size-5" /></span><p className="mt-4 text-xs font-bold uppercase tracking-[0.14em] text-[#7b8793]">Ending this period</p><p className="mt-1 text-3xl font-bold">{summary.ending}</p></article>
        <article className="rounded-2xl border border-[#dfe4e8] bg-white p-5 shadow-sm"><span className="grid size-10 place-items-center rounded-xl bg-[#f0edff] text-[#654ae2]"><CircleDollarSign className="size-5" /></span><p className="mt-4 text-xs font-bold uppercase tracking-[0.14em] text-[#7b8793]">Page plan value</p><p className="mt-1 text-3xl font-bold">${summary.pageValue.toFixed(2)}</p></article>
      </section>

      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <form onSubmit={applySearch} className="flex flex-col gap-3 sm:flex-row"><label className="relative flex-1"><span className="sr-only">Search subscriptions</span><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" /><input className="filter-control pl-9" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="Search subscriber, email or package…" /></label><button type="submit" className="rounded-xl bg-[#1d1f23] px-5 py-2.5 text-sm font-semibold text-white">Search</button><button type="button" onClick={() => { setSearchDraft(""); setSearch(""); setPage(1); }} className="pagination-link">Clear</button></form>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm"><p className="text-[#72808c]">{total.toLocaleString()} {total === 1 ? "subscription" : "subscriptions"}</p>{message ? <p role="status" className="font-semibold text-red-600">{message}</p> : null}</div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
        <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Subscriber</th><th>Package</th><th>Price</th><th>Status</th><th>Billing period</th><th>Provider</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td><span className="font-bold text-[#252d35]">{item.user.name}</span><span className="block text-xs text-[#7b8793]">{item.user.email}</span></td><td><span className="font-semibold">{item.package.title}</span><span className="block text-xs text-[#7b8793]">{item.package.duration_in_days} days · {item.package.stripe_product_type.replace("_", " ")}</span></td><td className="font-bold">${item.package.price.toFixed(2)}</td><td><span className={`status-badge ${badgeClass[item.status] ?? "bg-slate-100 text-slate-600"}`}>{item.status.replaceAll("_", " ")}</span>{item.cancel_at_period_end ? <span className="mt-1 block text-[11px] font-semibold text-amber-700">Cancels at period end</span> : null}</td><td><span className="whitespace-nowrap text-sm">{new Date(item.current_period_start).toLocaleDateString()}</span><span className="block whitespace-nowrap text-xs text-[#7b8793]">to {new Date(item.current_period_end).toLocaleDateString()}</span></td><td>{item.provider ? <code className="rounded-md bg-[#f0f2f4] px-2 py-1 text-xs">{item.provider}</code> : <span className="text-[#9aa4ad]">—</span>}</td></tr>)}</tbody></table></div>
        {loading ? <p className="p-10 text-center text-sm text-[#7b8793]">Loading subscriptions…</p> : null}
        {!loading && items.length === 0 ? <div className="empty-panel m-5">No subscriptions match the current search.</div> : null}
        <div className="flex items-center justify-between border-t border-[#edf0f2] px-5 py-4"><span className="text-xs text-[#7b8793]">Page {page} of {lastPage}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="pagination-link disabled:opacity-40">Previous</button><button type="button" disabled={page >= lastPage} onClick={() => setPage((value) => value + 1)} className="pagination-link disabled:opacity-40">Next</button></div></div>
      </section>
    </div>
  );
}
