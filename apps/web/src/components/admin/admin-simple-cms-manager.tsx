"use client";

import {
  ListChecks,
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
  AdminPermissions,
  AdminSimpleCmsItem,
  AdminSimpleCmsListResponse,
} from "@/types/admin";

export type SimpleCmsResource =
  | "genders"
  | "tags"
  | "years"
  | "professions";

type CmsField = "gender_name" | "tag_title" | "year" | "name";

interface SimpleCmsConfig {
  title: string;
  singular: string;
  field: CmsField;
  placeholder: string;
  description: string;
  professionRoutes: boolean;
  inputMode?: "numeric";
}

const configs: Record<SimpleCmsResource, SimpleCmsConfig> = {
  genders: {
    title: "Genders",
    singular: "Gender",
    field: "gender_name",
    placeholder: "e.g. Prefer not to say",
    description:
      "Manage the gender options available in HeyHomex registration and profile workflows.",
    professionRoutes: false,
  },
  tags: {
    title: "Tags",
    singular: "Tag",
    field: "tag_title",
    placeholder: "e.g. Island living",
    description:
      "Maintain reusable tags for source-compatible CMS and discovery content.",
    professionRoutes: false,
  },
  years: {
    title: "Years",
    singular: "Year",
    field: "year",
    placeholder: "e.g. 2026",
    description:
      "Control the year options used by events, content, and reporting workflows.",
    professionRoutes: false,
    inputMode: "numeric",
  },
  professions: {
    title: "Professions",
    singular: "Profession",
    field: "name",
    placeholder: "e.g. Real estate professional",
    description:
      "Manage the profession choices shown across customer and agent profile forms.",
    professionRoutes: true,
  },
};

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const emptyForm = { value: "", status: 0 as 0 | 1 };

const responseMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string };
  return { payload, message: payload.message ?? fallback };
};

export function AdminSimpleCmsManager({
  resource,
}: {
  resource: SimpleCmsResource;
}) {
  const config = configs[resource];
  const [items, setItems] = useState<AdminSimpleCmsItem[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] = useState<AdminSimpleCmsItem | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<AdminSimpleCmsItem | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      let response: Response;
      if (config.professionRoutes) {
        const query = new URLSearchParams({
          paginate: "true",
          page: String(page),
          length: "10",
          search,
          status,
          trashed: trashed ? "only" : "",
        });
        response = await fetch(
          `/api/backend/admin/${resource}/list?${query.toString()}`,
        );
      } else {
        response = await fetch(`/api/backend/admin/${resource}/all`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            paginate: true,
            page,
            length: 10,
            search,
            status,
            trashed: trashed ? "only" : "",
          }),
        });
      }
      const payload = (await response.json()) as AdminSimpleCmsListResponse & {
        message?: string;
      };
      if (!response.ok) {
        throw new Error(payload.message ?? `${config.title} could not be loaded.`);
      }
      setItems(payload.data.data);
      setPermissions(payload.data.permissions);
      setLastPage(payload.data.meta.last_page);
      setTotal(payload.data.meta.total);
    } catch (error) {
      setItems([]);
      setPermissions(noPermissions);
      setMessage(
        error instanceof Error
          ? error.message
          : `${config.title} could not be loaded.`,
      );
    } finally {
      setLoading(false);
    }
  }, [config, page, resource, search, status, trashed]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const itemValue = (item: AdminSimpleCmsItem) =>
    item[config.field] ?? "";

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setMessage("");
    setDialogOpen(true);
  };

  const openEdit = (item: AdminSimpleCmsItem) => {
    setEditing(item);
    setForm({ value: itemValue(item), status: item.status });
    setMessage("");
    setDialogOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const value = form.value.trim();
    if (!value) {
      setMessage(`${config.singular} is required.`);
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const isEditing = Boolean(editing);
      const path = config.professionRoutes
        ? isEditing
          ? `/api/backend/admin/${resource}/${editing?.id}/update`
          : `/api/backend/admin/${resource}/store`
        : `/api/backend/admin/${resource}${isEditing ? `/${editing?.id}` : ""}`;
      const body: Record<string, string | number> = {
        [config.field]: value,
        status: form.status,
      };
      if (config.professionRoutes && isEditing) body._method = "PATCH";
      const response = await fetch(path, {
        method: config.professionRoutes ? "POST" : isEditing ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await responseMessage(
        response,
        `${config.singular} could not be saved.`,
      );
      if (!response.ok) throw new Error(result.message);
      setDialogOpen(false);
      setEditing(null);
      if (!isEditing && page !== 1) setPage(1);
      else await load();
      setMessage(
        isEditing
          ? `${config.singular} updated.`
          : `${config.singular} created.`,
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : `${config.singular} could not be saved.`,
      );
    } finally {
      setSaving(false);
    }
  };

  const restore = async (item: AdminSimpleCmsItem) => {
    setMessage("");
    try {
      const response = await fetch(
        `/api/backend/admin/${resource}/restore/${item.id}`,
        { method: "POST" },
      );
      const result = await responseMessage(
        response,
        `${config.singular} could not be restored.`,
      );
      if (!response.ok) throw new Error(result.message);
      if (items.length === 1 && page > 1) setPage((value) => value - 1);
      else await load();
      setMessage(`${config.singular} restored.`);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : `${config.singular} could not be restored.`,
      );
    }
  };

  const remove = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setMessage("");
    try {
      const path = config.professionRoutes
        ? `/api/backend/admin/${resource}/${pendingDelete.id}/delete`
        : `/api/backend/admin/${resource}/${pendingDelete.id}`;
      const response = await fetch(path, { method: "DELETE" });
      const result = await responseMessage(
        response,
        `${config.singular} could not be deleted.`,
      );
      if (!response.ok) throw new Error(result.message);
      setPendingDelete(null);
      if (items.length === 1 && page > 1) setPage((value) => value - 1);
      else await load();
      setMessage(`${config.singular} moved to trash.`);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : `${config.singular} could not be deleted.`,
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="CMS configuration"
        title={config.title}
        description={config.description}
        icon={ListChecks}
        action={
          permissions.add && !trashed ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white hover:bg-[#6d52f5]"
            >
              <Plus className="size-4" /> Add {config.singular.toLowerCase()}
            </button>
          ) : undefined
        }
      />

      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setMessage("");
            setPage(1);
            setSearch(searchDraft.trim());
          }}
          className="grid gap-3 md:grid-cols-[minmax(240px,1fr)_180px_160px_auto]"
        >
          <label className="relative">
            <span className="sr-only">Search {config.title.toLowerCase()}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder={`Search ${config.title.toLowerCase()}…`}
            />
          </label>
          <select
            value={status}
            onChange={(event) => {
              setMessage("");
              setStatus(event.target.value);
              setPage(1);
            }}
            className="filter-control"
            aria-label="Filter by status"
          >
            <option value="">All status</option>
            <option value="1">Active</option>
            <option value="0">Inactive</option>
          </select>
          <button
            type="button"
            onClick={() => {
              setMessage("");
              setTrashed((value) => !value);
              setPage(1);
            }}
            className={`rounded-xl border px-4 text-sm font-semibold ${trashed ? "border-[#7b61ff] bg-[#f0edff] text-[#654ae2]" : "border-[#dfe4e8]"}`}
          >
            {trashed ? "Viewing trash" : "View trash"}
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#1d1f23] px-5 text-sm font-semibold text-white"
          >
            Search
          </button>
        </form>
        {message ? (
          <p className="mt-3 text-sm text-[#5b6670]" role="status">
            {message}
          </p>
        ) : null}
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>{config.singular}</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="font-bold">{itemValue(item)}</td>
                  <td>
                    <span
                      className={`status-badge ${item.status ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}
                    >
                      {item.status ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>
                    <div className="flex justify-end gap-2">
                      {!trashed && permissions.edit ? (
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="rounded-lg border border-[#dfe4e8] p-2"
                          aria-label={`Edit ${itemValue(item)}`}
                        >
                          <Pencil className="size-4" />
                        </button>
                      ) : null}
                      {permissions.delete ? (
                        <button
                          type="button"
                          onClick={() =>
                            trashed ? void restore(item) : setPendingDelete(item)
                          }
                          className="rounded-lg border border-[#dfe4e8] p-2"
                          aria-label={`${trashed ? "Restore" : "Delete"} ${itemValue(item)}`}
                        >
                          {trashed ? (
                            <RotateCcw className="size-4" />
                          ) : (
                            <Trash2 className="size-4 text-red-600" />
                          )}
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {loading ? (
          <p className="p-8 text-center text-sm text-[#7b8793]">
            Loading {config.title.toLowerCase()}…
          </p>
        ) : null}
        {!loading && items.length === 0 ? (
          <div className="empty-panel m-5">
            No {config.title.toLowerCase()} match the current filters.
          </div>
        ) : null}
        <div className="flex flex-col gap-3 border-t border-[#edf0f2] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-[#7b8793]">
            {total} total · Page {page} of {lastPage}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => {
                setMessage("");
                setPage((value) => value - 1);
              }}
              className="pagination-link disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= lastPage || loading}
              onClick={() => {
                setMessage("");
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
          aria-labelledby="simple-cms-dialog-title"
        >
          <form
            onSubmit={save}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="section-eyebrow">{config.singular} record</p>
                <h2
                  id="simple-cms-dialog-title"
                  className="mt-1 text-2xl font-bold"
                >
                  {editing
                    ? `Edit ${config.singular.toLowerCase()}`
                    : `Create ${config.singular.toLowerCase()}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDialogOpen(false)}
                className="rounded-lg border p-2"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            </div>
            <label className="mt-6 block text-sm font-semibold">
              {config.singular}
              <input
                autoFocus
                value={form.value}
                onChange={(event) =>
                  setForm((value) => ({ ...value, value: event.target.value }))
                }
                className="filter-control mt-2"
                placeholder={config.placeholder}
                maxLength={config.field === "year" ? 20 : 120}
                inputMode={config.inputMode}
              />
            </label>
            <label className="mt-4 flex items-center gap-3 rounded-xl border border-[#dfe4e8] p-4">
              <input
                type="checkbox"
                checked={form.status === 1}
                onChange={(event) =>
                  setForm((value) => ({
                    ...value,
                    status: event.target.checked ? 1 : 0,
                  }))
                }
                className="size-4"
              />
              <span>
                <b className="block text-sm">Active</b>
                <span className="text-xs text-[#7b8793]">
                  Make this option selectable across the platform.
                </span>
              </span>
            </label>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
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
                {saving ? "Saving…" : `Save ${config.singular.toLowerCase()}`}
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
          aria-labelledby="simple-cms-delete-title"
          aria-describedby="simple-cms-delete-description"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">Confirm deletion</p>
            <h2 id="simple-cms-delete-title" className="mt-1 text-2xl font-bold">
              Move {itemValue(pendingDelete)} to trash?
            </h2>
            <p
              id="simple-cms-delete-description"
              className="mt-3 text-sm leading-6 text-[#66727d]"
            >
              The record will be hidden from active lists and can be restored
              from the trash filter.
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
                {deleting ? "Deleting…" : "Move to trash"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
