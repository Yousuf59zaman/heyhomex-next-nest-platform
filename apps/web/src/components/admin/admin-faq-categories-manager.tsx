"use client";

import { FolderTree, Pencil, Plus, RotateCcw, Search, Trash2, X } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AdminPageHeader } from "./admin-page-header";
import type {
  AdminFaqCategory,
  AdminFaqCategoryListResponse,
  AdminMutationResponse,
} from "@/types/admin";

const blank = { title: "", slug: "", parent_id: "", status: 1 };

export function AdminFaqCategoriesManager() {
  const [items, setItems] = useState<AdminFaqCategory[]>([]);
  const [options, setOptions] = useState<AdminFaqCategory[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] = useState<AdminFaqCategory | null>(null);
  const [form, setForm] = useState(blank);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const [listResponse, optionsResponse] = await Promise.all([
        fetch("/api/backend/admin/faq-categories/all", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ page, length: 10, search, status, trashed: trashed ? "only" : "" }),
        }),
        fetch("/api/backend/admin/faq-categories", { cache: "no-store" }),
      ]);
      const payload = (await listResponse.json()) as AdminFaqCategoryListResponse & { message?: string };
      const optionPayload = (await optionsResponse.json()) as { data?: { data?: AdminFaqCategory[] }; message?: string };
      if (!listResponse.ok) throw new Error(payload.message ?? "FAQ categories could not be loaded.");
      if (!optionsResponse.ok) throw new Error(optionPayload.message ?? "Category options could not be loaded.");
      setItems(payload.data.data);
      setLastPage(payload.data.meta.last_page);
      setOptions(optionPayload.data?.data ?? []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "FAQ categories could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [page, search, status, trashed]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const create = () => { setEditing(null); setForm(blank); setOpen(true); };
  const edit = (item: AdminFaqCategory) => {
    setEditing(item);
    setForm({ title: item.title, slug: item.slug, parent_id: item.parent_id ?? "", status: item.status });
    setOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.title.trim() || !form.slug.trim()) return setMessage("Title and slug are required.");
    setSaving(true);
    try {
      const response = await fetch(`/api/backend/admin/faq-categories${editing ? `/${editing.id}` : ""}`, {
        method: editing ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, title: form.title.trim(), slug: form.slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") }),
      });
      const payload = (await response.json()) as AdminMutationResponse<AdminFaqCategory> & { message?: string };
      if (!response.ok) throw new Error(payload.message ?? "Category could not be saved.");
      setOpen(false);
      setMessage(editing ? "FAQ category updated." : "FAQ category created.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Category could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const changeTrash = async (item: AdminFaqCategory) => {
    const response = await fetch(`/api/backend/admin/faq-categories/${trashed ? `restore/${item.id}` : item.id}`, { method: trashed ? "POST" : "DELETE" });
    const payload = (await response.json()) as { message?: string };
    if (!response.ok) return setMessage(payload.message ?? "Action could not be completed.");
    setMessage(trashed ? "FAQ category restored." : "FAQ category moved to trash.");
    await load();
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader eyebrow="Knowledge base" title="FAQ Categories" description="Organize help content into reusable parent and child categories with recoverable administration actions." icon={FolderTree} action={<button type="button" onClick={create} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold"><Plus className="size-4" /> Add category</button>} />
      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <form onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(searchDraft.trim()); }} className="grid gap-3 md:grid-cols-[minmax(240px,1fr)_180px_160px_auto]">
          <label className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" /><input className="filter-control pl-9" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="Search categories…" /></label>
          <select className="filter-control" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All status</option><option value="1">Active</option><option value="0">Inactive</option></select>
          <button type="button" onClick={() => { setTrashed((value) => !value); setPage(1); }} className={`rounded-xl border px-4 text-sm font-semibold ${trashed ? "border-[#7b61ff] bg-[#f0edff] text-[#654ae2]" : "border-[#dfe4e8]"}`}>{trashed ? "Viewing trash" : "View trash"}</button>
          <button type="submit" className="rounded-xl bg-[#1d1f23] px-5 text-sm font-semibold text-white">Search</button>
        </form>
        {message ? <p className="mt-3 text-sm text-[#5b6670]" role="status">{message}</p> : null}
      </section>
      <section className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
        <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Title</th><th>Slug</th><th>Parent</th><th>Status</th><th className="text-right">Actions</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td className="font-bold">{item.title}</td><td><code className="rounded-md bg-[#f0f2f4] px-2 py-1 text-xs">{item.slug}</code></td><td>{item.parent?.title ?? "—"}</td><td><span className={`status-badge ${item.status ? "bg-emerald-50 text-emerald-700" : ""}`}>{item.status ? "Active" : "Inactive"}</span></td><td><div className="flex justify-end gap-2">{!trashed ? <button type="button" onClick={() => edit(item)} className="rounded-lg border p-2" aria-label={`Edit ${item.title}`}><Pencil className="size-4" /></button> : null}<button type="button" onClick={() => changeTrash(item)} className="rounded-lg border p-2" aria-label={`${trashed ? "Restore" : "Delete"} ${item.title}`}>{trashed ? <RotateCcw className="size-4" /> : <Trash2 className="size-4 text-red-600" />}</button></div></td></tr>)}</tbody></table></div>
        {loading ? <p className="p-8 text-center text-sm text-[#7b8793]">Loading categories…</p> : null}{!loading && !items.length ? <div className="empty-panel m-5">No FAQ categories match these filters.</div> : null}
        <div className="flex items-center justify-between border-t px-5 py-4"><span className="text-xs text-[#7b8793]">Page {page} of {lastPage}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="pagination-link disabled:opacity-40">Previous</button><button type="button" disabled={page >= lastPage} onClick={() => setPage((value) => value + 1)} className="pagination-link disabled:opacity-40">Next</button></div></div>
      </section>
      {open ? <div className="fixed inset-0 z-[70] grid place-items-center bg-black/45 p-4"><form onSubmit={save} className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl"><div className="flex justify-between"><div><p className="section-eyebrow">FAQ structure</p><h2 className="mt-1 text-2xl font-bold">{editing ? "Edit category" : "Create category"}</h2></div><button type="button" onClick={() => setOpen(false)} className="rounded-lg border p-2" aria-label="Close"><X className="size-4" /></button></div><div className="mt-6 grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Title<input autoFocus className="filter-control mt-2" value={form.title} onChange={(event) => setForm((value) => ({ ...value, title: event.target.value, ...(!editing ? { slug: event.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") } : {}) }))} /></label><label className="text-sm font-semibold">Slug<input className="filter-control mt-2" value={form.slug} onChange={(event) => setForm((value) => ({ ...value, slug: event.target.value }))} /></label></div><label className="mt-4 block text-sm font-semibold">Parent category<select className="filter-control mt-2" value={form.parent_id} onChange={(event) => setForm((value) => ({ ...value, parent_id: event.target.value }))}><option value="">No parent</option>{options.filter((item) => item.id !== editing?.id).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label><label className="mt-4 flex items-center gap-3 rounded-xl border p-4"><input type="checkbox" checked={form.status === 1} onChange={(event) => setForm((value) => ({ ...value, status: event.target.checked ? 1 : 0 }))} className="size-4" /><span className="text-sm font-semibold">Active category</span></label><div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className="pagination-link">Cancel</button><button type="submit" disabled={saving} className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save category"}</button></div></form></div> : null}
    </div>
  );
}
