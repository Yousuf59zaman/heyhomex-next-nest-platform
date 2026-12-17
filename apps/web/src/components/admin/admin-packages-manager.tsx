"use client";

import {
  ArchiveRestore,
  Check,
  PackageOpen,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AdminPageHeader } from "./admin-page-header";
import type {
  AdminPackage,
  AdminPackageDetail,
  AdminPackageListResponse,
  AdminPackageMutationResponse,
  AdminPermissions,
} from "@/types/admin";

type PackageForm = Omit<AdminPackage, "id" | "slug" | "user_types" | "interval" | "trial_days">;

const emptyDetail = (order = 1): AdminPackageDetail => ({
  detail_title: "",
  description: "",
  order,
});

const emptyForm = (): PackageForm => ({
  title: "",
  stripe_product_type: "recurring",
  duration_in_days: 30,
  package_for: 1,
  price: 0,
  details: [emptyDetail()],
  status: 1,
});

const packageAudience: Record<1 | 2 | 3, string> = {
  1: "Users",
  2: "Agents",
  3: "Advertisers",
};

export function AdminPackagesManager({
  title = "Packages",
  description = "Create role-specific recurring or one-time plans, order package benefits, control availability, and recover deleted records.",
}: {
  title?: string;
  description?: string;
} = {}) {
  const [items, setItems] = useState<AdminPackage[]>([]);
  const [permissions, setPermissions] = useState<AdminPermissions>({ add: false, edit: false, delete: false });
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [audience, setAudience] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] = useState<AdminPackage | null>(null);
  const [form, setForm] = useState<PackageForm>(emptyForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<AdminPackage | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async (clearMessage = true) => {
    await Promise.resolve();
    setLoading(true);
    if (clearMessage) setMessage("");
    const query = new URLSearchParams({ page: String(page), length: "10" });
    if (search) query.set("search", search);
    if (status) query.set("status", status);
    if (audience) query.set("package_for", audience);
    if (trashed) query.set("trashed", "only");
    try {
      const response = await fetch(`/api/backend/admin/packages/list?${query}`);
      const payload = (await response.json()) as AdminPackageListResponse & { message?: string };
      if (!response.ok) throw new Error(payload.message ?? "Packages could not be loaded.");
      setItems(payload.data.data);
      setLastPage(payload.data.meta.last_page);
      setTotal(payload.data.meta.total);
      setPermissions(payload.data.permissions);
    } catch (error) {
      setItems([]);
      setMessage(error instanceof Error ? error.message : "Packages could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [audience, page, search, status, trashed]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setMessage("");
    setDialogOpen(true);
  };

  const openEdit = (item: AdminPackage) => {
    setEditing(item);
    setForm({
      title: item.title,
      stripe_product_type: item.stripe_product_type,
      duration_in_days: item.duration_in_days,
      package_for: item.package_for,
      price: item.price,
      details: item.details.length ? item.details.map((detail) => ({ ...detail })) : [emptyDetail()],
      status: item.status,
    });
    setMessage("");
    setDialogOpen(true);
  };

  const updateDetail = (index: number, changes: Partial<AdminPackageDetail>) => {
    setForm((current) => ({
      ...current,
      details: current.details.map((detail, detailIndex) =>
        detailIndex === index ? { ...detail, ...changes } : detail,
      ),
    }));
  };

  const removeDetail = (index: number) => {
    setForm((current) => ({
      ...current,
      details: current.details
        .filter((_, detailIndex) => detailIndex !== index)
        .map((detail, detailIndex) => ({ ...detail, order: detailIndex + 1 })),
    }));
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const title = form.title.trim();
    const details = form.details
      .map((detail, index) => ({
        detail_title: detail.detail_title.trim(),
        description: detail.description.trim(),
        order: index + 1,
      }))
      .filter((detail) => detail.detail_title);
    if (!title) return setMessage("Package title is required.");
    if (form.price < 0) return setMessage("Price cannot be negative.");
    if (form.duration_in_days < 1) return setMessage("Duration must be at least one day.");
    if (!details.length) return setMessage("Add at least one package feature.");
    setSaving(true);
    setMessage("");
    try {
      const path = editing ? `${editing.id}/update` : "store";
      const response = await fetch(`/api/backend/admin/packages/${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, title, details }),
      });
      const payload = (await response.json()) as AdminPackageMutationResponse & { message?: string };
      if (!response.ok) throw new Error(payload.message ?? "Package could not be saved.");
      setDialogOpen(false);
      setMessage(editing ? "Package updated." : "Package created.");
      await load(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Package could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const changeTrashState = async (item: AdminPackage, restore: boolean) => {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/backend/admin/packages/${item.id}/${restore ? "restore" : "delete"}`,
        { method: "POST" },
      );
      const payload = (await response.json()) as { message?: string };
      if (!response.ok) throw new Error(payload.message ?? "Package could not be updated.");
      setPendingDelete(null);
      setMessage(restore ? "Package restored and activated." : "Package moved to trash.");
      await load(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Package could not be updated.");
    } finally {
      setSaving(false);
    }
  };

  const clearFilters = () => {
    setSearchDraft("");
    setSearch("");
    setStatus("");
    setAudience("");
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Billing configuration"
        title={title}
        description={description}
        icon={PackageOpen}
        action={permissions.add ? <button type="button" onClick={openCreate} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white hover:bg-[#6d52f5]"><Plus className="size-4" /> Add package</button> : null}
      />

      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <form onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(searchDraft.trim()); }} className="grid gap-3 lg:grid-cols-[minmax(220px,1fr)_160px_160px_150px_auto_auto]">
          <label className="relative"><span className="sr-only">Search packages</span><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" /><input className="filter-control pl-9" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="Search title or description…" /></label>
          <select aria-label="Filter package audience" className="filter-control" value={audience} onChange={(event) => { setAudience(event.target.value); setPage(1); }}><option value="">All audiences</option><option value="1">Users</option><option value="2">Agents</option><option value="3">Advertisers</option></select>
          <select aria-label="Filter package status" className="filter-control" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All status</option><option value="1">Active</option><option value="0">Inactive</option></select>
          <button type="button" onClick={() => { setTrashed((value) => !value); setPage(1); }} className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold ${trashed ? "border-[#7b61ff] bg-[#f0edff] text-[#654ae2]" : "border-[#dfe4e8]"}`}><ArchiveRestore className="size-4" /> {trashed ? "Viewing trash" : "View trash"}</button>
          <button type="submit" className="rounded-xl bg-[#1d1f23] px-5 text-sm font-semibold text-white">Search</button>
          <button type="button" onClick={clearFilters} className="pagination-link">Clear</button>
        </form>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm"><p className="text-[#72808c]">{total.toLocaleString()} {total === 1 ? "package" : "packages"}</p>{message ? <p role="status" className="font-semibold text-[#5b6670]">{message}</p> : null}</div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead><tr><th>Package</th><th>Audience</th><th>Billing</th><th>Benefits</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
            <tbody>{items.map((item) => <tr key={item.id}><td><span className="font-bold text-[#252d35]">{item.title}</span><code className="mt-1 block text-[11px] text-[#87939e]">{item.slug}</code></td><td><span className="status-badge bg-[#f0edff] text-[#654ae2]">{packageAudience[item.package_for]}</span></td><td><b className="block">${item.price.toFixed(2)}</b><span className="text-xs text-[#7b8793]">{item.stripe_product_type.replace("_", " ")} · {item.duration_in_days} days</span></td><td><ul className="min-w-48 space-y-1">{item.details.slice(0, 3).map((detail) => <li key={`${item.id}-${detail.order}`} className="flex items-start gap-1.5 text-xs text-[#64717c]"><Check className="mt-0.5 size-3.5 shrink-0 text-emerald-600" /> {detail.detail_title}</li>)}{item.details.length > 3 ? <li className="text-xs font-semibold text-[#6550d9]">+{item.details.length - 3} more</li> : null}</ul></td><td><span className={`status-badge ${item.status ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{item.status ? "Active" : "Inactive"}</span></td><td><div className="flex justify-end gap-2">{!trashed && permissions.edit ? <button type="button" onClick={() => openEdit(item)} className="rounded-lg border border-[#dfe4e8] p-2" aria-label={`Edit ${item.title}`}><Pencil className="size-4" /></button> : null}{trashed ? <button type="button" disabled={saving} onClick={() => void changeTrashState(item, true)} className="rounded-lg border border-[#dfe4e8] p-2" aria-label={`Restore ${item.title}`}><RotateCcw className="size-4" /></button> : permissions.delete ? <button type="button" onClick={() => setPendingDelete(item)} className="rounded-lg border border-[#dfe4e8] p-2" aria-label={`Delete ${item.title}`}><Trash2 className="size-4 text-red-600" /></button> : null}</div></td></tr>)}</tbody>
          </table>
        </div>
        {loading ? <p className="p-10 text-center text-sm text-[#7b8793]">Loading packages…</p> : null}
        {!loading && items.length === 0 ? <div className="empty-panel m-5">No packages match the current filters.</div> : null}
        <div className="flex items-center justify-between border-t border-[#edf0f2] px-5 py-4"><span className="text-xs text-[#7b8793]">Page {page} of {lastPage}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="pagination-link disabled:opacity-40">Previous</button><button type="button" disabled={page >= lastPage} onClick={() => setPage((value) => value + 1)} className="pagination-link disabled:opacity-40">Next</button></div></div>
      </section>

      {dialogOpen ? <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/45 p-4"><form onSubmit={save} className="my-6 w-full max-w-3xl rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-start justify-between gap-4"><div><p className="section-eyebrow">Package record</p><h2 className="mt-1 text-2xl font-bold">{editing ? "Edit package" : "Create package"}</h2></div><button type="button" disabled={saving} onClick={() => setDialogOpen(false)} className="rounded-lg border p-2" aria-label="Close package form"><X className="size-4" /></button></div><div className="mt-6 grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold sm:col-span-2">Title<input autoFocus className="filter-control mt-2" value={form.title} onChange={(event) => setForm((value) => ({ ...value, title: event.target.value }))} maxLength={120} placeholder="e.g. Agent Growth" /></label><label className="text-sm font-semibold">Audience<select className="filter-control mt-2" value={form.package_for} onChange={(event) => setForm((value) => ({ ...value, package_for: Number(event.target.value) as 1 | 2 | 3 }))}><option value="1">Users</option><option value="2">Agents</option><option value="3">Advertisers</option></select></label><label className="text-sm font-semibold">Product type<select className="filter-control mt-2" value={form.stripe_product_type} onChange={(event) => setForm((value) => ({ ...value, stripe_product_type: event.target.value as "recurring" | "one_time" }))}><option value="recurring">Recurring</option><option value="one_time">One time</option></select></label><label className="text-sm font-semibold">Price (USD)<input type="number" min="0" step="0.01" className="filter-control mt-2" value={form.price} onChange={(event) => setForm((value) => ({ ...value, price: Number(event.target.value) }))} /></label><label className="text-sm font-semibold">Duration (days)<input type="number" min="1" max="3650" className="filter-control mt-2" value={form.duration_in_days} onChange={(event) => setForm((value) => ({ ...value, duration_in_days: Number(event.target.value) }))} /></label></div><div className="mt-6"><div className="flex items-center justify-between"><div><p className="text-sm font-bold">Package benefits</p><p className="text-xs text-[#7b8793]">Benefits are shown in this order on subscription cards.</p></div><button type="button" onClick={() => setForm((value) => ({ ...value, details: [...value.details, emptyDetail(value.details.length + 1)] }))} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-bold"><Plus className="size-3.5" /> Add benefit</button></div><div className="mt-3 space-y-3">{form.details.map((detail, index) => <div key={index} className="grid gap-3 rounded-xl border border-[#e2e7eb] bg-[#fafbfc] p-3 sm:grid-cols-[1fr_1.4fr_auto]"><label className="text-xs font-semibold">Benefit {index + 1}<input className="filter-control mt-1" value={detail.detail_title} onChange={(event) => updateDetail(index, { detail_title: event.target.value })} maxLength={120} placeholder="Feature title" /></label><label className="text-xs font-semibold">Description<input className="filter-control mt-1" value={detail.description} onChange={(event) => updateDetail(index, { description: event.target.value })} maxLength={500} placeholder="Optional detail" /></label><button type="button" disabled={form.details.length === 1} onClick={() => removeDetail(index)} className="self-end rounded-lg border p-3 disabled:opacity-30" aria-label={`Remove benefit ${index + 1}`}><Trash2 className="size-4 text-red-600" /></button></div>)}</div></div><label className="mt-5 flex items-center gap-3 rounded-xl border border-[#dfe4e8] p-4"><input type="checkbox" checked={form.status === 1} onChange={(event) => setForm((value) => ({ ...value, status: event.target.checked ? 1 : 0 }))} className="size-4" /><span><b className="block text-sm">Active package</b><span className="text-xs text-[#7b8793]">Visible to eligible users and available for subscription.</span></span></label>{message ? <p className="mt-4 text-sm font-semibold text-red-600" role="alert">{message}</p> : null}<div className="mt-6 flex justify-end gap-2"><button type="button" disabled={saving} onClick={() => setDialogOpen(false)} className="pagination-link">Cancel</button><button type="submit" disabled={saving} className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save package"}</button></div></form></div> : null}

      {pendingDelete ? <div className="fixed inset-0 z-[80] grid place-items-center bg-black/45 p-4"><section role="dialog" aria-modal="true" aria-labelledby="delete-package-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><div className="flex justify-between gap-4"><div><p className="section-eyebrow">Recoverable deletion</p><h2 id="delete-package-title" className="mt-1 text-2xl font-bold">Move {pendingDelete.title} to trash?</h2></div><button type="button" disabled={saving} onClick={() => setPendingDelete(null)} className="rounded-lg border p-2" aria-label="Close"><X className="size-4" /></button></div><p className="mt-4 text-sm leading-6 text-[#65727e]">The package will be hidden from eligible users and deactivated. It remains available from the trash view for restoration.</p><div className="mt-6 flex justify-end gap-2"><button type="button" disabled={saving} onClick={() => setPendingDelete(null)} className="pagination-link">Cancel</button><button type="button" disabled={saving} onClick={() => void changeTrashState(pendingDelete, false)} className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{saving ? "Moving…" : "Move to trash"}</button></div></section></div> : null}
    </div>
  );
}
