"use client";

import {
  ClipboardList,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type {
  AdminPermissions,
  AdminQuestionGroup,
  AdminQuestionGroupListResponse,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

const emptyForm = { name: "", is_active: true };
const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const errorMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  return Array.isArray(payload.message)
    ? payload.message.join(" ")
    : (payload.message ?? fallback);
};

export function AdminQuestionGroupsManager() {
  const [items, setItems] = useState<AdminQuestionGroup[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] = useState<AdminQuestionGroup | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<AdminQuestionGroup | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        length: "10",
        trashed: trashed ? "only" : "",
      });
      if (search) params.set("search", search);
      if (status) params.set("status", status);
      const response = await fetch(
        `/api/backend/admin/question-banks/group/list?${params.toString()}`,
      );
      const payload = (await response.json()) as
        | AdminQuestionGroupListResponse
        | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "message" in payload && payload.message
            ? payload.message
            : "Question groups could not be loaded.",
        );
      }
      setItems(payload.data.data);
      setPermissions(payload.data.permissions);
      setLastPage(payload.data.meta.last_page);
      setTotal(payload.data.meta.total);
    } catch (error) {
      setItems([]);
      setPermissions(noPermissions);
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Question groups could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, status, trashed]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const clearFeedback = () => {
    setMessage("");
    setIsError(false);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    clearFeedback();
    setDialogOpen(true);
  };

  const openEdit = (item: AdminQuestionGroup) => {
    setEditing(item);
    setForm({ name: item.name, is_active: item.is_active });
    clearFeedback();
    setDialogOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const name = form.name.trim();
    if (!name) {
      setIsError(true);
      return setMessage("Question group name is required.");
    }
    setSaving(true);
    clearFeedback();
    try {
      const response = await fetch(
        editing
          ? `/api/backend/admin/question-banks/group/${editing.id}/update`
          : "/api/backend/admin/question-banks/group/store",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name, is_active: form.is_active }),
        },
      );
      if (!response.ok) {
        throw new Error(
          await errorMessage(response, "Question group could not be saved."),
        );
      }
      const wasEditing = Boolean(editing);
      setDialogOpen(false);
      setEditing(null);
      if (!wasEditing && page !== 1) setPage(1);
      else await load();
      setMessage(
        wasEditing ? "Question group updated." : "Question group created.",
      );
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Question group could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!pendingDelete) return;
    setSaving(true);
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/question-banks/group/${pendingDelete.id}/delete`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        throw new Error(
          await errorMessage(response, "Question group could not be deleted."),
        );
      }
      setPendingDelete(null);
      await load();
      setMessage("Question group moved to trash.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Question group could not be deleted.",
      );
    } finally {
      setSaving(false);
    }
  };

  const restore = async (item: AdminQuestionGroup) => {
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/question-banks/group/restore/${item.id}`,
        { method: "POST" },
      );
      if (!response.ok) {
        throw new Error(
          await errorMessage(response, "Question group could not be restored."),
        );
      }
      await load();
      setMessage("Question group restored.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Question group could not be restored.",
      );
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Question bank"
        title="Question groups"
        description="Organize onboarding and discovery questions into reusable, status-controlled groups."
        icon={ClipboardList}
        action={
          permissions.add && !trashed ? (
            <button type="button" onClick={openCreate} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white">
              <Plus className="size-4" /> Create question group
            </button>
          ) : undefined
        }
      />

      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <form onSubmit={(event) => { event.preventDefault(); clearFeedback(); setPage(1); setSearch(searchDraft.trim()); }} className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_160px_150px_auto]">
          <label className="relative">
            <span className="sr-only">Search question groups</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} className="filter-control pl-9" placeholder="Search question groups…" />
          </label>
          <select value={status} onChange={(event) => { clearFeedback(); setStatus(event.target.value); setPage(1); }} className="filter-control" aria-label="Filter question groups by status">
            <option value="">All status</option>
            <option value="1">Active</option>
            <option value="0">Inactive</option>
          </select>
          <button type="button" onClick={() => { clearFeedback(); setTrashed((value) => !value); setPage(1); }} className={`rounded-xl border px-4 text-sm font-semibold ${trashed ? "border-[#7b61ff] bg-[#f0edff] text-[#654ae2]" : "border-[#dfe4e8]"}`}>
            {trashed ? "Viewing trash" : "View trash"}
          </button>
          <button type="submit" className="rounded-xl bg-[#1d1f23] px-5 text-sm font-semibold text-white">Search</button>
        </form>
        {message ? <p className={`mt-3 text-sm ${isError ? "text-red-600" : "text-[#5b6670]"}`} role={isError ? "alert" : "status"}>{message}</p> : null}
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[760px]">
            <thead><tr><th>Name</th><th>Created</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="font-bold">{item.name}</td>
                  <td>{new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(item.created_at))}</td>
                  <td><span className={`status-badge ${item.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{item.is_active ? "Active" : "Inactive"}</span></td>
                  <td><div className="flex justify-end gap-2">
                    {trashed ? <button type="button" onClick={() => void restore(item)} className="icon-action" aria-label={`Restore ${item.name}`}><RotateCcw className="size-4" /></button> : <>
                      {permissions.edit ? <button type="button" onClick={() => openEdit(item)} className="icon-action" aria-label={`Edit ${item.name}`}><Pencil className="size-4" /></button> : null}
                      {permissions.delete ? <button type="button" onClick={() => setPendingDelete(item)} className="icon-action text-red-600" aria-label={`Move ${item.name} to trash`}><Trash2 className="size-4" /></button> : null}
                    </>}
                  </div></td>
                </tr>
              ))}
              {!loading && !items.length ? <tr><td colSpan={4} className="py-12 text-center text-[#7b8793]">No question groups found.</td></tr> : null}
              {loading ? <tr><td colSpan={4} className="py-12 text-center text-[#7b8793]">Loading question groups…</td></tr> : null}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-[#edf0f2] px-4 py-4 text-sm text-[#66727d] sm:flex-row sm:items-center sm:justify-between">
          <span>{total} question groups</span>
          <div className="flex items-center gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="pagination-link disabled:opacity-40">Previous</button>
            <span>Page {page} of {Math.max(lastPage, 1)}</span>
            <button type="button" disabled={page >= lastPage} onClick={() => setPage((value) => value + 1)} className="pagination-link disabled:opacity-40">Next</button>
          </div>
        </div>
      </section>

      {dialogOpen ? <div className="fixed inset-0 z-[70] grid place-items-center bg-black/45 p-4" role="dialog" aria-modal="true" aria-labelledby="question-group-dialog-title">
        <form onSubmit={(event) => void save(event)} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
          <div className="flex items-start justify-between"><div><p className="section-eyebrow">Question bank</p><h2 id="question-group-dialog-title" className="mt-1 text-2xl font-bold">{editing ? "Edit question group" : "Create question group"}</h2></div><button type="button" onClick={() => setDialogOpen(false)} className="icon-action" aria-label="Close dialog"><X className="size-5" /></button></div>
          <label className="mt-6 block text-sm font-semibold">Group name<input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} className="filter-control mt-2" maxLength={120} required /></label>
          <label className="mt-4 flex items-center gap-3 rounded-xl border border-[#dfe4e8] p-4 text-sm font-semibold"><input type="checkbox" checked={form.is_active} onChange={(event) => setForm((current) => ({ ...current, is_active: event.target.checked }))} className="size-4 accent-[#7b61ff]" />Active group</label>
          <div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setDialogOpen(false)} className="pagination-link">Cancel</button><button type="submit" disabled={saving} className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving…" : editing ? "Save changes" : "Create group"}</button></div>
        </form>
      </div> : null}

      {pendingDelete ? <div className="fixed inset-0 z-[75] grid place-items-center bg-black/45 p-4" role="alertdialog" aria-modal="true" aria-labelledby="question-group-delete-title">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><p className="section-eyebrow text-red-600">Confirm deletion</p><h2 id="question-group-delete-title" className="mt-1 text-2xl font-bold">Move {pendingDelete.name} to trash?</h2><p className="mt-3 text-sm leading-6 text-[#66727d]">The group can be restored from the trash filter.</p><div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setPendingDelete(null)} className="pagination-link">Cancel</button><button type="button" disabled={saving} onClick={() => void remove()} className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{saving ? "Deleting…" : "Move to trash"}</button></div></div>
      </div> : null}
    </div>
  );
}
