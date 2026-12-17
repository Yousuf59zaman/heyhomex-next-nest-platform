"use client";

import { Languages, Pencil, Plus, RotateCcw, Search, Trash2, X } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AdminPageHeader } from "./admin-page-header";
import type {
  AdminLanguage,
  AdminLanguageListResponse,
  AdminMutationResponse,
} from "@/types/admin";

const emptyForm = { language_name: "", status: 1 };

export function AdminLanguagesManager() {
  const [items, setItems] = useState<AdminLanguage[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] = useState<AdminLanguage | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/backend/admin/languages/all", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ page, length: 10, search, status, trashed: trashed ? "only" : "" }),
      });
      const payload = (await response.json()) as AdminLanguageListResponse & { message?: string };
      if (!response.ok) throw new Error(payload.message ?? "Languages could not be loaded.");
      setItems(payload.data.data);
      setLastPage(payload.data.meta.last_page);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Languages could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [page, search, status, trashed]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (item: AdminLanguage) => {
    setEditing(item);
    setForm({ language_name: item.language_name, status: item.status });
    setDialogOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.language_name.trim()) return setMessage("Language name is required.");
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(`/api/backend/admin/languages${editing ? `/${editing.id}` : ""}`, {
        method: editing ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, language_name: form.language_name.trim() }),
      });
      const payload = (await response.json()) as AdminMutationResponse<AdminLanguage> & { message?: string };
      if (!response.ok) throw new Error(payload.message ?? "Language could not be saved.");
      setDialogOpen(false);
      setMessage(editing ? "Language updated." : "Language created.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Language could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const changeTrashState = async (item: AdminLanguage) => {
    const path = trashed ? `restore/${item.id}` : item.id;
    const response = await fetch(`/api/backend/admin/languages/${path}`, { method: trashed ? "POST" : "DELETE" });
    const payload = (await response.json()) as { status?: boolean; message?: string };
    if (!response.ok) return setMessage(payload.message ?? "Action could not be completed.");
    setMessage(trashed ? "Language restored." : "Language moved to trash.");
    await load();
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader eyebrow="CMS configuration" title="Languages" description="Manage the language options used throughout HeyHomeX while preserving recoverable, audited changes." icon={Languages} action={<button type="button" onClick={openCreate} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white hover:bg-[#6d52f5]"><Plus className="size-4" /> Add language</button>} />

      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <form onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(searchDraft.trim()); }} className="grid gap-3 md:grid-cols-[minmax(240px,1fr)_180px_160px_auto]">
          <label className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" /><input value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} className="filter-control pl-9" placeholder="Search languages…" /></label>
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="filter-control"><option value="">All status</option><option value="1">Active</option><option value="0">Inactive</option></select>
          <button type="button" onClick={() => { setTrashed((value) => !value); setPage(1); }} className={`rounded-xl border px-4 text-sm font-semibold ${trashed ? "border-[#7b61ff] bg-[#f0edff] text-[#654ae2]" : "border-[#dfe4e8]"}`}>{trashed ? "Viewing trash" : "View trash"}</button>
          <button type="submit" className="rounded-xl bg-[#1d1f23] px-5 text-sm font-semibold text-white">Search</button>
        </form>
        {message ? <p className="mt-3 text-sm text-[#5b6670]" role="status">{message}</p> : null}
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
        <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Language</th><th>Code</th><th>Status</th><th className="text-right">Actions</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td className="font-bold">{item.language_name}</td><td><code className="rounded-md bg-[#f0f2f4] px-2 py-1 text-xs">{item.code}</code></td><td><span className={`status-badge ${item.status ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{item.status ? "Active" : "Inactive"}</span></td><td><div className="flex justify-end gap-2">{!trashed ? <button type="button" onClick={() => openEdit(item)} className="rounded-lg border border-[#dfe4e8] p-2" aria-label={`Edit ${item.language_name}`}><Pencil className="size-4" /></button> : null}<button type="button" onClick={() => changeTrashState(item)} className="rounded-lg border border-[#dfe4e8] p-2" aria-label={`${trashed ? "Restore" : "Delete"} ${item.language_name}`}>{trashed ? <RotateCcw className="size-4" /> : <Trash2 className="size-4 text-red-600" />}</button></div></td></tr>)}</tbody></table></div>
        {loading ? <p className="p-8 text-center text-sm text-[#7b8793]">Loading languages…</p> : null}
        {!loading && items.length === 0 ? <div className="empty-panel m-5">No languages match the current filters.</div> : null}
        <div className="flex items-center justify-between border-t border-[#edf0f2] px-5 py-4"><span className="text-xs text-[#7b8793]">Page {page} of {lastPage}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="pagination-link disabled:opacity-40">Previous</button><button type="button" disabled={page >= lastPage} onClick={() => setPage((value) => value + 1)} className="pagination-link disabled:opacity-40">Next</button></div></div>
      </section>

      {dialogOpen ? <div className="fixed inset-0 z-[70] grid place-items-center bg-black/45 p-4"><form onSubmit={save} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-start justify-between"><div><p className="section-eyebrow">Language record</p><h2 className="mt-1 text-2xl font-bold">{editing ? "Edit language" : "Create language"}</h2></div><button type="button" onClick={() => setDialogOpen(false)} className="rounded-lg border p-2" aria-label="Close"><X className="size-4" /></button></div><label className="mt-6 block text-sm font-semibold">Language name<input autoFocus value={form.language_name} onChange={(event) => setForm((value) => ({ ...value, language_name: event.target.value }))} className="filter-control mt-2" placeholder="e.g. Hawaiian" maxLength={80} /></label><label className="mt-4 flex items-center gap-3 rounded-xl border border-[#dfe4e8] p-4"><input type="checkbox" checked={form.status === 1} onChange={(event) => setForm((value) => ({ ...value, status: event.target.checked ? 1 : 0 }))} className="size-4" /><span><b className="block text-sm">Active</b><span className="text-xs text-[#7b8793]">Make this language selectable across the platform.</span></span></label><div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setDialogOpen(false)} className="pagination-link">Cancel</button><button type="submit" disabled={saving} className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save language"}</button></div></form></div> : null}
    </div>
  );
}
