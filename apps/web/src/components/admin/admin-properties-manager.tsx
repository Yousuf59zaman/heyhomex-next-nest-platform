"use client";

import Image from "next/image";
import { Building2, MapPin, Search } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AdminPageHeader } from "./admin-page-header";
import type { AdminProperty, AdminPropertyListResponse } from "@/types/admin";

export function AdminPropertiesManager() {
  const [items, setItems] = useState<AdminProperty[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/backend/admin/properties/all", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ page, length: 9, search, status }),
      });
      const payload = (await response.json()) as AdminPropertyListResponse & { message?: string };
      if (!response.ok) throw new Error(payload.message ?? "Properties could not be loaded.");
      setItems(payload.data.data);
      setLastPage(payload.data.meta.last_page);
      setTotal(payload.data.meta.total);
    } catch (error) {
      setItems([]);
      setMessage(error instanceof Error ? error.message : "Properties could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  };

  return (
    <div className="mx-auto max-w-[1380px] space-y-6">
      <AdminPageHeader eyebrow="Listing oversight" title="Properties" description="Review the live property inventory, listing state, assigned agent, location, and publishing coverage." icon={Building2} />
      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm"><form onSubmit={submitSearch} className="grid gap-3 md:grid-cols-[minmax(240px,1fr)_200px_auto_auto]"><label className="relative"><span className="sr-only">Search properties</span><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" /><input value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} className="filter-control pl-9" placeholder="Search name, city or address…" /></label><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="filter-control" aria-label="Filter publication status"><option value="">All listing states</option><option value="1">Published</option><option value="0">Not published</option></select><button type="submit" className="rounded-xl bg-[#1d1f23] px-5 text-sm font-semibold text-white">Search</button><button type="button" onClick={() => { setSearchDraft(""); setSearch(""); setStatus(""); setPage(1); }} className="pagination-link">Clear</button></form><div className="mt-3 flex items-center justify-between text-sm"><p className="text-[#72808c]">{total.toLocaleString()} {total === 1 ? "property" : "properties"}</p>{message ? <p role="status" className="font-semibold text-red-600">{message}</p> : null}</div></section>
      {loading ? <div className="empty-panel">Loading property inventory…</div> : null}
      {!loading && !items.length ? <div className="empty-panel">No properties match the current filters.</div> : null}
      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{items.map((item) => <article key={item.id} className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm"><div className="relative aspect-[16/9] bg-[#e6ebef]">{item.image_url ? <Image src={item.image_url} alt={item.name} fill sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw" className="object-cover" /> : null}<span className={`status-badge absolute left-4 top-4 ${item.status === "PUBLISHED" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{item.status.replaceAll("_", " ")}</span></div><div className="p-5"><div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-bold">{item.name}</h2><p className="mt-1 flex items-center gap-1 text-sm text-[#74818d]"><MapPin className="size-4" /> {item.city}</p></div><b>${item.price.toLocaleString()}</b></div><p className="mt-4 line-clamp-1 text-sm text-[#6f7c87]">{item.address}</p><div className="mt-4 flex items-center justify-between border-t border-[#edf0f2] pt-4 text-xs"><span>Agent: <b>{item.agent}</b></span><span>{new Date(item.created_at).toLocaleDateString()}</span></div></div></article>)}</section>
      <div className="flex items-center justify-between rounded-2xl border border-[#dfe4e8] bg-white px-5 py-4"><span className="text-xs text-[#7b8793]">Page {page} of {lastPage}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="pagination-link disabled:opacity-40">Previous</button><button type="button" disabled={page >= lastPage} onClick={() => setPage((value) => value + 1)} className="pagination-link disabled:opacity-40">Next</button></div></div>
    </div>
  );
}
