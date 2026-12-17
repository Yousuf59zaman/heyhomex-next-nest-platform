"use client";

import Image from "next/image";
import { CalendarDays, CheckCircle2, ExternalLink, Eye, Megaphone, MousePointerClick, Search, WalletCards, X, XCircle } from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { AdminPageHeader } from "./admin-page-header";
import type { AdminAdvertisement, AdminAdvertisementListResponse } from "@/types/admin";

const approvalLabels = ["Pending", "Approved", "Denied"] as const;
const approvalClasses = [
  "bg-amber-100 text-amber-800",
  "bg-emerald-100 text-emerald-800",
  "bg-red-100 text-red-700",
] as const;

const displayUtcDate = (value: string | Date) =>
  new Date(value).toLocaleDateString(undefined, { timeZone: "UTC" });

export function AdminAdvertisementsManager() {
  const [items, setItems] = useState<AdminAdvertisement[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [titleDraft, setTitleDraft] = useState("");
  const [title, setTitle] = useState("");
  const [approvalStatus, setApprovalStatus] = useState("");
  const [type, setType] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState<AdminAdvertisement | null>(null);
  const [action, setAction] = useState<"approve" | "reject">("approve");
  const [reviewNote, setReviewNote] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    setMessage("");
    const query = new URLSearchParams({ page: String(page), length: "9" });
    if (title) query.set("title", title);
    if (approvalStatus) query.set("approved_admin_status", approvalStatus);
    if (type) query.set("type", type);
    if (startDate) query.set("start_date", startDate);
    if (endDate) query.set("end_date", endDate);
    try {
      const response = await fetch(`/api/backend/admin/advertisements/list?${query}`);
      const payload = (await response.json()) as AdminAdvertisementListResponse & { message?: string };
      if (!response.ok) throw new Error(payload.message ?? "Advertisements could not be loaded.");
      setItems(payload.data.data);
      setLastPage(payload.data.meta.last_page);
      setTotal(payload.data.meta.total);
    } catch (error) {
      setItems([]);
      setMessage(error instanceof Error ? error.message : "Advertisements could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [approvalStatus, endDate, page, startDate, title, type]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const stats = useMemo(() => ({
    pending: items.filter(({ approved_admin_status }) => approved_admin_status === 0).length,
    approved: items.filter(({ approved_admin_status }) => approved_admin_status === 1).length,
    impressions: items.reduce((sum, item) => sum + item.total_impressions, 0),
    clicks: items.reduce((sum, item) => sum + item.total_clicks, 0),
    balance: items.reduce((sum, item) => sum + item.remaining_balance, 0),
  }), [items]);

  const submitFilters = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setTitle(titleDraft.trim());
  };

  const clear = () => {
    setTitleDraft("");
    setTitle("");
    setApprovalStatus("");
    setType("");
    setStartDate("");
    setEndDate("");
    setPage(1);
  };

  const openReview = (item: AdminAdvertisement, nextAction: "approve" | "reject") => {
    setSelected(item);
    setAction(nextAction);
    setReviewNote("");
    setMessage("");
  };

  const submitReview = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected) return;
    if (action === "reject" && !reviewNote.trim()) {
      setMessage("A rejection reason is required.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`/api/backend/admin/advertisements/${selected.id}/toggle-approval`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ approved_admin_status: action === "approve" ? 1 : 2, message: reviewNote.trim() || undefined }),
      });
      const payload = (await response.json()) as { status?: string; message?: string };
      if (!response.ok) throw new Error(payload.message ?? "Advertisement review could not be saved.");
      setSelected(null);
      await load();
      setMessage(`Advertisement ${action === "approve" ? "approved" : "rejected"}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Advertisement review could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1420px] space-y-6">
      <AdminPageHeader eyebrow="Advertising moderation" title="Advertisements" description="Review advertiser submissions, schedules, placements, balances, engagement, and source-compatible approval decisions." icon={Megaphone} />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"><div className="metric-tile"><Megaphone className="size-5 text-amber-600" /><p className="mt-3 text-2xl font-bold">{stats.pending}</p><p className="text-xs text-[#77838e]">Pending on page</p></div><div className="metric-tile"><CheckCircle2 className="size-5 text-emerald-600" /><p className="mt-3 text-2xl font-bold">{stats.approved}</p><p className="text-xs text-[#77838e]">Approved on page</p></div><div className="metric-tile"><Eye className="size-5 text-blue-600" /><p className="mt-3 text-2xl font-bold">{stats.impressions.toLocaleString()}</p><p className="text-xs text-[#77838e]">Impressions</p></div><div className="metric-tile"><MousePointerClick className="size-5 text-violet-600" /><p className="mt-3 text-2xl font-bold">{stats.clicks.toLocaleString()}</p><p className="text-xs text-[#77838e]">Clicks</p></div><div className="metric-tile"><WalletCards className="size-5 text-emerald-600" /><p className="mt-3 text-2xl font-bold">${stats.balance.toLocaleString()}</p><p className="text-xs text-[#77838e]">Remaining balance</p></div></section>

      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm"><form onSubmit={submitFilters} className="grid gap-3 xl:grid-cols-[minmax(220px,1fr)_160px_140px_160px_160px_auto_auto]"><label className="relative"><span className="sr-only">Search advertisements</span><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" /><input value={titleDraft} onChange={(event) => setTitleDraft(event.target.value)} className="filter-control pl-9" placeholder="Search title…" /></label><select value={approvalStatus} onChange={(event) => { setApprovalStatus(event.target.value); setPage(1); }} className="filter-control" aria-label="Approval status"><option value="">All approval</option><option value="0">Pending</option><option value="1">Approved</option><option value="2">Denied</option></select><select value={type} onChange={(event) => { setType(event.target.value); setPage(1); }} className="filter-control" aria-label="Advertisement type"><option value="">All types</option><option value="1">Image</option><option value="2">Video</option></select><input type="date" value={startDate} onChange={(event) => { setStartDate(event.target.value); setPage(1); }} className="filter-control" aria-label="Starts after" /><input type="date" value={endDate} onChange={(event) => { setEndDate(event.target.value); setPage(1); }} className="filter-control" aria-label="Ends before" /><button type="submit" className="rounded-xl bg-[#1d1f23] px-5 text-sm font-semibold text-white">Filter</button><button type="button" onClick={clear} className="pagination-link">Clear</button></form><div className="mt-3 flex items-center justify-between text-sm"><p className="text-[#72808c]">{total.toLocaleString()} advertisements</p>{message ? <p role="status" className="font-semibold text-[#5f52bd]">{message}</p> : null}</div></section>

      {loading ? <div className="empty-panel">Loading advertisements…</div> : null}
      {!loading && !items.length ? <div className="empty-panel">No advertisements match the current filters.</div> : null}
      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{items.map((item) => { const ctr = item.total_impressions ? ((item.total_clicks / item.total_impressions) * 100).toFixed(2) : "0.00"; return <article key={item.id} className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm"><div className="relative aspect-[16/9] bg-[#e6ebef]"><Image src={item.image_url} alt={item.title} fill sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw" className="object-cover" /><span className={`status-badge absolute left-4 top-4 ${approvalClasses[item.approved_admin_status]}`}>{approvalLabels[item.approved_admin_status]}</span></div><div className="p-5"><div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-bold">{item.title}</h2><p className="mt-1 text-xs text-[#74818d]">{item.advertiser.name} · {item.placement.name}</p></div><a href={item.destination_url} target="_blank" rel="noreferrer" className="rounded-lg border border-[#dfe4e8] p-2" aria-label={`Open ${item.title} destination`}><ExternalLink className="size-4" /></a></div><div className="mt-5 grid grid-cols-3 gap-2 text-center"><div className="rounded-xl bg-[#f6f8f9] p-3"><b className="block">{item.total_impressions}</b><span className="text-[10px] text-[#75818d]">Impressions</span></div><div className="rounded-xl bg-[#f6f8f9] p-3"><b className="block">{item.total_clicks}</b><span className="text-[10px] text-[#75818d]">Clicks</span></div><div className="rounded-xl bg-[#f6f8f9] p-3"><b className="block">{ctr}%</b><span className="text-[10px] text-[#75818d]">CTR</span></div></div><p className="mt-4 flex items-center gap-2 text-xs text-[#74818d]"><CalendarDays className="size-4" /> {displayUtcDate(item.starts_at)} – {displayUtcDate(item.ends_at)}</p><div className="mt-5 flex gap-2 border-t border-[#edf0f2] pt-4">{item.approved_admin_status !== 1 ? <button type="button" onClick={() => openReview(item, "approve")} className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white"><CheckCircle2 className="size-4" /> Approve</button> : null}{item.approved_admin_status !== 2 ? <button type="button" onClick={() => openReview(item, "reject")} className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-red-200 px-3 py-2.5 text-xs font-bold text-red-700"><XCircle className="size-4" /> Reject</button> : null}</div></div></article>; })}</section>
      <div className="flex items-center justify-between rounded-2xl border border-[#dfe4e8] bg-white px-5 py-4"><span className="text-xs text-[#7b8793]">Page {page} of {lastPage}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="pagination-link disabled:opacity-40">Previous</button><button type="button" disabled={page >= lastPage} onClick={() => setPage((value) => value + 1)} className="pagination-link disabled:opacity-40">Next</button></div></div>

      {selected ? <div className="fixed inset-0 z-[70] grid place-items-center bg-black/45 p-4"><form onSubmit={submitReview} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-start justify-between gap-4"><div><p className="section-eyebrow">Advertisement review</p><h2 className="mt-1 text-2xl font-bold">{action === "approve" ? "Approve" : "Reject"} submission</h2><p className="mt-1 text-sm text-[#74818d]">{selected.title}</p></div><button type="button" disabled={saving} onClick={() => setSelected(null)} className="rounded-lg border p-2" aria-label="Close"><X className="size-4" /></button></div><label className="mt-6 block text-sm font-semibold">Review note {action === "reject" ? <span className="text-red-600">(required)</span> : <span className="text-[#82909b]">(optional)</span>}<textarea value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} className="filter-control mt-2 min-h-28 resize-y" maxLength={500} placeholder={action === "reject" ? "Explain why the advertisement is being rejected…" : "Add a message for the advertiser…"} /></label><div className="mt-6 flex justify-end gap-2"><button type="button" disabled={saving} onClick={() => setSelected(null)} className="pagination-link">Cancel</button><button type="submit" disabled={saving} className={`rounded-xl px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50 ${action === "approve" ? "bg-emerald-600" : "bg-red-600"}`}>{saving ? "Saving…" : action === "approve" ? "Approve advertisement" : "Reject advertisement"}</button></div></form></div> : null}
    </div>
  );
}
