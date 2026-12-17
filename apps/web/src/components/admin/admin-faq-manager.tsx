"use client";

import { BookOpenText, Pencil, Plus, RotateCcw, Search, Trash2, X } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AdminPageHeader } from "./admin-page-header";
import type {
  AdminFaq,
  AdminFaqCategory,
  AdminFaqListResponse,
  AdminMutationResponse,
} from "@/types/admin";

interface FaqForm {
  title: string;
  cat_id: string;
  type: number;
  description: string;
  embed_url: string;
  attachment: string;
  status: number;
}

const blank: FaqForm = { title: "", cat_id: "", type: 1, description: "", embed_url: "", attachment: "", status: 1 };
const typeNames: Record<number, string> = { 1: "Article", 2: "Image", 3: "Attachment", 4: "Embedded video" };

export function AdminFaqManager() {
  const [items, setItems] = useState<AdminFaq[]>([]);
  const [categories, setCategories] = useState<AdminFaqCategory[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] = useState<AdminFaq | null>(null);
  const [form, setForm] = useState<FaqForm>(blank);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const [faqResponse, categoryResponse] = await Promise.all([
        fetch("/api/backend/admin/faqs/all", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ page, length: 10, search, status, trashed: trashed ? "only" : "" }),
        }),
        fetch("/api/backend/admin/faq-categories", { cache: "no-store" }),
      ]);
      const payload = (await faqResponse.json()) as AdminFaqListResponse & { message?: string };
      const categoryPayload = (await categoryResponse.json()) as { data?: { data?: AdminFaqCategory[] }; message?: string };
      if (!faqResponse.ok) throw new Error(payload.message ?? "FAQ content could not be loaded.");
      if (!categoryResponse.ok) throw new Error(categoryPayload.message ?? "FAQ categories could not be loaded.");
      setItems(payload.data.data);
      setLastPage(payload.data.meta.last_page);
      setCategories(categoryPayload.data?.data ?? []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "FAQ content could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [page, search, status, trashed]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const create = () => {
    setEditing(null);
    setForm({ ...blank, cat_id: categories[0]?.id ?? "" });
    setOpen(true);
  };

  const edit = (item: AdminFaq) => {
    setEditing(item);
    setForm({
      title: item.title,
      cat_id: item.cat_id,
      type: item.type,
      description: item.description ?? "",
      embed_url: item.embed_url ?? "",
      attachment: item.attachment ?? "",
      status: item.status,
    });
    setOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.title.trim() || !form.cat_id) return setMessage("Title and category are required.");
    if (form.type === 1 && !form.description.trim()) return setMessage("Article content is required.");
    if (form.type === 4 && !form.embed_url.trim()) return setMessage("Embed URL is required.");
    if ([2, 3].includes(form.type) && !form.attachment) return setMessage("Select an attachment.");
    setSaving(true);
    try {
      const response = await fetch(`/api/backend/admin/faqs${editing ? `/${editing.id}` : ""}`, {
        method: editing ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, title: form.title.trim() }),
      });
      const payload = (await response.json()) as AdminMutationResponse<AdminFaq> & { message?: string };
      if (!response.ok) throw new Error(payload.message ?? "FAQ could not be saved.");
      setOpen(false);
      setMessage(editing ? "FAQ updated." : "FAQ created.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "FAQ could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const changeTrash = async (item: AdminFaq) => {
    const response = await fetch(`/api/backend/admin/faqs/${trashed ? `restore/${item.id}` : item.id}`, { method: trashed ? "POST" : "DELETE" });
    const payload = (await response.json()) as { message?: string };
    if (!response.ok) return setMessage(payload.message ?? "Action could not be completed.");
    setMessage(trashed ? "FAQ restored." : "FAQ moved to trash.");
    await load();
  };

  const readAttachment = (file?: File) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setMessage("Reviewer attachments are limited to 2 MB.");
    const reader = new FileReader();
    reader.onload = () => setForm((value) => ({ ...value, attachment: String(reader.result ?? "") }));
    reader.readAsDataURL(file);
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader eyebrow="Knowledge base" title="Frequently Asked Questions" description="Create grouped, searchable help content with article, image, document, and embedded-media formats." icon={BookOpenText} action={<button type="button" onClick={create} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold"><Plus className="size-4" /> Add FAQ</button>} />
      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <form onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(searchDraft.trim()); }} className="grid gap-3 md:grid-cols-[minmax(240px,1fr)_180px_160px_auto]">
          <label className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" /><input className="filter-control pl-9" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="Search FAQ content…" /></label>
          <select className="filter-control" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All status</option><option value="1">Active</option><option value="0">Inactive</option></select>
          <button type="button" onClick={() => { setTrashed((value) => !value); setPage(1); }} className={`rounded-xl border px-4 text-sm font-semibold ${trashed ? "border-[#7b61ff] bg-[#f0edff] text-[#654ae2]" : "border-[#dfe4e8]"}`}>{trashed ? "Viewing trash" : "View trash"}</button>
          <button type="submit" className="rounded-xl bg-[#1d1f23] px-5 text-sm font-semibold text-white">Search</button>
        </form>
        {message ? <p className="mt-3 text-sm text-[#5b6670]" role="status">{message}</p> : null}
      </section>
      <section className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
        <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>Question</th><th>Category</th><th>Content type</th><th>Status</th><th className="text-right">Actions</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td><span className="font-bold">{item.title}</span>{item.description ? <span className="block max-w-xl truncate text-xs text-[#7b8793]">{item.description.replace(/<[^>]*>/g, "")}</span> : null}</td><td>{item.category?.title ?? "Uncategorized"}</td><td><span className="status-badge">{typeNames[item.type] ?? `Type ${item.type}`}</span></td><td><span className={`status-badge ${item.status ? "bg-emerald-50 text-emerald-700" : ""}`}>{item.status ? "Active" : "Inactive"}</span></td><td><div className="flex justify-end gap-2">{!trashed ? <button type="button" onClick={() => edit(item)} className="rounded-lg border p-2" aria-label={`Edit ${item.title}`}><Pencil className="size-4" /></button> : null}<button type="button" onClick={() => changeTrash(item)} className="rounded-lg border p-2" aria-label={`${trashed ? "Restore" : "Delete"} ${item.title}`}>{trashed ? <RotateCcw className="size-4" /> : <Trash2 className="size-4 text-red-600" />}</button></div></td></tr>)}</tbody></table></div>
        {loading ? <p className="p-8 text-center text-sm text-[#7b8793]">Loading FAQ content…</p> : null}{!loading && !items.length ? <div className="empty-panel m-5">No FAQ entries match these filters.</div> : null}
        <div className="flex items-center justify-between border-t px-5 py-4"><span className="text-xs text-[#7b8793]">Page {page} of {lastPage}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="pagination-link disabled:opacity-40">Previous</button><button type="button" disabled={page >= lastPage} onClick={() => setPage((value) => value + 1)} className="pagination-link disabled:opacity-40">Next</button></div></div>
      </section>
      {open ? <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/45 p-4"><form onSubmit={save} className="my-6 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl"><div className="flex justify-between"><div><p className="section-eyebrow">Help content</p><h2 className="mt-1 text-2xl font-bold">{editing ? "Edit FAQ" : "Create FAQ"}</h2></div><button type="button" onClick={() => setOpen(false)} className="rounded-lg border p-2" aria-label="Close"><X className="size-4" /></button></div><label className="mt-6 block text-sm font-semibold">Question<input autoFocus className="filter-control mt-2" value={form.title} onChange={(event) => setForm((value) => ({ ...value, title: event.target.value }))} /></label><div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Category<select className="filter-control mt-2" value={form.cat_id} onChange={(event) => setForm((value) => ({ ...value, cat_id: event.target.value }))}><option value="">Select category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.title}</option>)}</select></label><label className="text-sm font-semibold">Content type<select className="filter-control mt-2" value={form.type} onChange={(event) => setForm((value) => ({ ...value, type: Number(event.target.value), description: "", embed_url: "", attachment: "" }))}>{Object.entries(typeNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>{form.type === 1 ? <label className="mt-4 block text-sm font-semibold">Answer<textarea className="filter-control mt-2 min-h-40 resize-y" value={form.description} onChange={(event) => setForm((value) => ({ ...value, description: event.target.value }))} /></label> : null}{form.type === 4 ? <label className="mt-4 block text-sm font-semibold">Embed URL<input type="url" className="filter-control mt-2" value={form.embed_url} onChange={(event) => setForm((value) => ({ ...value, embed_url: event.target.value }))} placeholder="https://www.youtube.com/embed/…" /></label> : null}{[2, 3].includes(form.type) ? <label className="mt-4 block rounded-xl border border-dashed border-[#cfd7de] p-4 text-sm font-semibold">{form.type === 2 ? "Image" : "Document"}<input type="file" accept={form.type === 2 ? "image/*" : ".pdf,.doc,.docx,.txt"} onChange={(event) => readAttachment(event.target.files?.[0])} className="mt-2 block w-full text-sm" />{form.attachment ? <span className="mt-2 block text-xs font-normal text-emerald-700">Attachment ready</span> : null}</label> : null}<label className="mt-4 flex items-center gap-3 rounded-xl border p-4"><input type="checkbox" checked={form.status === 1} onChange={(event) => setForm((value) => ({ ...value, status: event.target.checked ? 1 : 0 }))} className="size-4" /><span className="text-sm font-semibold">Publish this FAQ</span></label><div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className="pagination-link">Cancel</button><button type="submit" disabled={saving} className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save FAQ"}</button></div></form></div> : null}
    </div>
  );
}
