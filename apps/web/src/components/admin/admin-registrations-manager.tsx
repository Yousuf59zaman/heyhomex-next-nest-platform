"use client";

import Link from "next/link";
import { Download, Eye, Search, ShieldCheck, UserRound, X } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AdminPageHeader } from "./admin-page-header";
import type { AdminUserItem, AdminUserListResponse, AdminUserResponse } from "@/types/admin";

const roleLabel = (value: string) =>
  value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

const initials = (item: AdminUserItem) =>
  `${item.first_name.charAt(0)}${item.last_name.charAt(0)}`.toUpperCase();

export function AdminRegistrationsManager() {
  const [items, setItems] = useState<AdminUserItem[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState<AdminUserItem | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/backend/admin/users/all", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ page, length: 10, search, status, role }),
      });
      const payload = (await response.json()) as AdminUserListResponse & { message?: string };
      if (!response.ok) throw new Error(payload.message ?? "Registrations could not be loaded.");
      setItems(payload.data.data);
      setLastPage(payload.data.meta.last_page);
      setTotal(payload.data.meta.total);
    } catch (error) {
      setItems([]);
      setMessage(error instanceof Error ? error.message : "Registrations could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [page, role, search, status]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  };

  const clear = () => {
    setSearchDraft("");
    setSearch("");
    setStatus("");
    setRole("");
    setPage(1);
  };

  const updateStatus = async () => {
    if (!selected) return;
    setSaving(true);
    const nextStatus = selected.status !== 1;
    try {
      const response = await fetch(`/api/backend/admin/users/${selected.id}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = (await response.json()) as AdminUserResponse & { message?: string };
      if (!response.ok) throw new Error(payload.message ?? "Account status could not be updated.");
      setSelected(null);
      await load();
      setMessage(`${payload.data.name} is now ${nextStatus ? "active" : "inactive"}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Account status could not be updated.");
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const escape = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const rows = items.map((item) => [
      item.name,
      item.email,
      item.user_type.map(({ name }) => roleLabel(name)).join(" / "),
      item.is_verified ? "Verified" : "Unverified",
      item.status === 1 ? "Active" : "Inactive",
      new Date(item.created_at).toLocaleDateString(),
    ]);
    const csv = [["User", "Email", "Roles", "Verification", "Status", "Registered"], ...rows]
      .map((row) => row.map(escape).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "heyhomex-registrations.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[1380px] space-y-6">
      <AdminPageHeader eyebrow="User management" title="Recent registrations" description="Search every reviewer account, inspect assigned workspaces, and safely manage access from the source-compatible admin workflow." icon={UserRound} action={<button type="button" disabled={!items.length} onClick={exportCsv} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white disabled:opacity-50"><Download className="size-4" /> Export current page</button>} />

      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <form onSubmit={submitSearch} className="grid gap-3 lg:grid-cols-[minmax(240px,1fr)_180px_190px_auto_auto]">
          <label className="relative"><span className="sr-only">Search registrations</span><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" /><input value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} className="filter-control pl-9" placeholder="Search name or email…" /></label>
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="filter-control" aria-label="Filter by status"><option value="">All statuses</option><option value="1">Active</option><option value="0">Inactive</option></select>
          <select value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }} className="filter-control" aria-label="Filter by role"><option value="">All workspaces</option><option value="KAMAINA">Kama&apos;aina</option><option value="MILITARY">Military</option><option value="INVESTOR">Investor</option><option value="AGENT">Agent</option><option value="ADVERTISER">Advertiser</option><option value="ADMIN">Admin</option></select>
          <button type="submit" className="rounded-xl bg-[#1d1f23] px-5 text-sm font-semibold text-white">Search</button>
          <button type="button" onClick={clear} className="pagination-link">Clear</button>
        </form>
        <div className="mt-3 flex items-center justify-between gap-3 text-sm"><p className="text-[#72808c]">{total.toLocaleString()} registration{total === 1 ? "" : "s"}</p>{message ? <p role="status" className="font-semibold text-[#5f52bd]">{message}</p> : null}</div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
        <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>User</th><th>Workspaces</th><th>Verification</th><th>Registered</th><th>Status</th><th className="text-right">Actions</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td><div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eeeaff] font-bold text-[#6b52e8]">{initials(item)}</span><span><b className="block text-[#252d35]">{item.name}</b><span className="text-xs text-[#7a8792]">{item.email}</span></span></div></td><td><div className="flex max-w-xs flex-wrap gap-1">{item.user_type.map(({ slug, name }) => <span key={slug} className="status-badge bg-[#f0edff] text-[#654ae2]">{roleLabel(name)}</span>)}</div></td><td>{item.is_verified ? <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700"><ShieldCheck className="size-4" /> Verified</span> : <span className="text-xs text-[#8a96a0]">Pending</span>}</td><td>{new Date(item.created_at).toLocaleDateString()}</td><td><span className={`status-badge ${item.status === 1 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{item.status === 1 ? "Active" : "Inactive"}</span></td><td><div className="flex justify-end gap-2"><Link href={`/admin-panel/registrations/${item.id}`} className="rounded-lg border border-[#dfe4e8] p-2" aria-label={`View ${item.name}`}><Eye className="size-4" /></Link><button type="button" onClick={() => setSelected(item)} className="rounded-lg border border-[#dfe4e8] px-3 py-2 text-xs font-bold">{item.status === 1 ? "Deactivate" : "Activate"}</button></div></td></tr>)}</tbody></table></div>
        {loading ? <p className="p-8 text-center text-sm text-[#7b8793]">Loading registrations…</p> : null}
        {!loading && !items.length ? <div className="empty-panel m-5">No registrations match the current filters.</div> : null}
        <div className="flex items-center justify-between border-t border-[#edf0f2] px-5 py-4"><span className="text-xs text-[#7b8793]">Page {page} of {lastPage}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="pagination-link disabled:opacity-40">Previous</button><button type="button" disabled={page >= lastPage} onClick={() => setPage((value) => value + 1)} className="pagination-link disabled:opacity-40">Next</button></div></div>
      </section>

      {selected ? <div className="fixed inset-0 z-[70] grid place-items-center bg-black/45 p-4"><section role="dialog" aria-modal="true" aria-labelledby="status-dialog-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><div className="flex justify-between gap-4"><div><p className="section-eyebrow">Confirm status change</p><h2 id="status-dialog-title" className="mt-1 text-2xl font-bold">{selected.status === 1 ? "Deactivate" : "Activate"} {selected.name}?</h2></div><button type="button" disabled={saving} onClick={() => setSelected(null)} className="rounded-lg border p-2" aria-label="Close"><X className="size-4" /></button></div><p className="mt-4 text-sm leading-6 text-[#65727e]">This changes account access immediately and records the action in the admin audit log.</p><div className="mt-6 flex justify-end gap-2"><button type="button" disabled={saving} onClick={() => setSelected(null)} className="pagination-link">Cancel</button><button type="button" disabled={saving} onClick={() => void updateStatus()} className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{saving ? "Updating…" : "Confirm"}</button></div></section></div> : null}
    </div>
  );
}
