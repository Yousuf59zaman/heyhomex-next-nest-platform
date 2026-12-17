"use client";

import {
  ListChecks,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type {
  AdminLeadStatus,
  AdminLeadStatusListResponse,
  AdminPermissions,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const emptyForm = {
  name: "",
  status: 1 as 0 | 1,
};

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  if (Array.isArray(payload.message)) return payload.message.join(" ");
  return payload.message ?? fallback;
};

export function AdminLeadStatusesManager() {
  const [items, setItems] = useState<AdminLeadStatus[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<AdminLeadStatus | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<AdminLeadStatus | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        length: "10",
      });
      if (search) params.set("search", search);
      if (status) params.set("status", status);
      const response = await fetch(
        `/api/backend/admin/lead-statuses/list?${params.toString()}`,
      );
      const payload = (await response.json()) as
        | AdminLeadStatusListResponse
        | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "message" in payload && payload.message
            ? payload.message
            : "Lead statuses could not be loaded.",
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
          : "Lead statuses could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setMessage("");
    setIsError(false);
    setDialogOpen(true);
  };

  const openEdit = (item: AdminLeadStatus) => {
    setEditing(item);
    setForm({ name: item.name, status: item.status });
    setMessage("");
    setIsError(false);
    setDialogOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const name = form.name.trim();
    if (!name) {
      setIsError(true);
      setMessage("Lead status name is required.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(
        editing
          ? `/api/backend/admin/lead-statuses/${editing.id}/update`
          : "/api/backend/admin/lead-statuses/store",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name,
            status: form.status,
            ...(editing ? { _method: "PATCH" } : {}),
          }),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Lead status could not be saved."),
        );
      }
      const wasEditing = Boolean(editing);
      setDialogOpen(false);
      setEditing(null);
      setIsError(false);
      if (!wasEditing && page !== 1) setPage(1);
      else await load();
      setMessage(
        wasEditing ? "Lead status updated." : "Lead status created.",
      );
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Lead status could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/backend/admin/lead-statuses/${pendingDelete.id}/delete`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ _method: "DELETE" }),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Lead status could not be deleted."),
        );
      }
      setPendingDelete(null);
      if (items.length === 1 && page > 1) setPage((value) => value - 1);
      else await load();
      setIsError(false);
      setMessage("Lead status deleted.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Lead status could not be deleted.",
      );
    } finally {
      setDeleting(false);
    }
  };

  const clearFeedback = () => {
    setMessage("");
    setIsError(false);
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Lead operations"
        title="Lead statuses"
        description="Configure the active pipeline labels used to classify and follow up property leads."
        icon={ListChecks}
        action={
          permissions.add ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white hover:bg-[#6d52f5]"
            >
              <Plus className="size-4" /> Create lead status
            </button>
          ) : undefined
        }
      />

      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            clearFeedback();
            setPage(1);
            setSearch(searchDraft.trim());
          }}
          className="grid gap-3 md:grid-cols-[minmax(240px,1fr)_180px_auto]"
        >
          <label className="relative">
            <span className="sr-only">Search lead statuses</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="Search lead statuses…"
            />
          </label>
          <select
            value={status}
            onChange={(event) => {
              clearFeedback();
              setStatus(event.target.value);
              setPage(1);
            }}
            className="filter-control"
            aria-label="Filter lead statuses by status"
          >
            <option value="">All status</option>
            <option value="1">Active</option>
            <option value="0">Inactive</option>
          </select>
          <button
            type="submit"
            className="rounded-xl bg-[#1d1f23] px-5 text-sm font-semibold text-white"
          >
            Search
          </button>
        </form>
        {message ? (
          <p
            className={`mt-3 text-sm ${isError ? "text-red-600" : "text-[#5b6670]"}`}
            role={isError ? "alert" : "status"}
          >
            {message}
          </p>
        ) : null}
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[720px]">
            <thead>
              <tr>
                <th>Name</th>
                <th>Created</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="font-bold">{item.name}</td>
                  <td>
                    {new Intl.DateTimeFormat("en-US", {
                      dateStyle: "medium",
                    }).format(new Date(item.created_at))}
                  </td>
                  <td>
                    <span
                      className={`status-badge ${item.status ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}
                    >
                      {item.status ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>
                    <div className="flex justify-end gap-2">
                      {permissions.edit ? (
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="icon-action"
                          aria-label={`Edit ${item.name}`}
                        >
                          <Pencil className="size-4" />
                        </button>
                      ) : null}
                      {permissions.delete ? (
                        <button
                          type="button"
                          onClick={() => setPendingDelete(item)}
                          className="icon-action text-red-600"
                          aria-label={`Delete ${item.name}`}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && !items.length ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-[#7b8793]">
                    No lead statuses found.
                  </td>
                </tr>
              ) : null}
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-[#7b8793]">
                    Loading lead statuses…
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-[#edf0f2] px-4 py-4 text-sm text-[#66727d] sm:flex-row sm:items-center sm:justify-between">
          <span>{total} lead statuses</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => {
                clearFeedback();
                setPage((value) => value - 1);
              }}
              className="pagination-link disabled:opacity-40"
            >
              Previous
            </button>
            <span>
              Page {page} of {Math.max(lastPage, 1)}
            </span>
            <button
              type="button"
              disabled={page >= lastPage}
              onClick={() => {
                clearFeedback();
                setPage((value) => value + 1);
              }}
              className="pagination-link disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {dialogOpen ? (
        <div
          className="fixed inset-0 z-[70] grid place-items-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lead-status-dialog-title"
        >
          <form
            onSubmit={(event) => void save(event)}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="section-eyebrow">Lead pipeline</p>
                <h2 id="lead-status-dialog-title" className="mt-1 text-2xl font-bold">
                  {editing ? "Edit lead status" : "Create lead status"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDialogOpen(false)}
                className="icon-action"
                aria-label="Close dialog"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="mt-6 space-y-4">
              <label className="block text-sm font-semibold">
                Name
                <input
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  className="filter-control mt-2"
                  maxLength={120}
                  placeholder="e.g. Follow-up scheduled"
                  required
                />
              </label>
              <label className="flex items-center gap-3 rounded-xl border border-[#dfe4e8] p-4 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={form.status === 1}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      status: event.target.checked ? 1 : 0,
                    }))
                  }
                  className="size-4 accent-[#7b61ff]"
                />
                Active status
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setDialogOpen(false)}
                className="pagination-link"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {saving
                  ? "Saving…"
                  : editing
                    ? "Save changes"
                    : "Create status"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {pendingDelete ? (
        <div
          className="fixed inset-0 z-[75] grid place-items-center bg-black/45 p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="lead-status-delete-title"
          aria-describedby="lead-status-delete-description"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">Confirm deletion</p>
            <h2 id="lead-status-delete-title" className="mt-1 text-2xl font-bold">
              Delete {pendingDelete.name}?
            </h2>
            <p
              id="lead-status-delete-description"
              className="mt-3 text-sm leading-6 text-[#66727d]"
            >
              This label will be removed from the active lead-status
              configuration.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="pagination-link"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void remove()}
                className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {deleting ? "Deleting…" : "Delete status"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
