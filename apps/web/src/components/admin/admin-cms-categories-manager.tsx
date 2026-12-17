"use client";

import {
  FolderTree,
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
  AdminCmsCategoryItem,
  AdminCmsCategoryListResponse,
  AdminPermissions,
} from "@/types/admin";

export type CmsCategoryResource =
  | "event-categories"
  | "news-categories"
  | "portfolio-categories"
  | "tutorial-categories";

interface CmsCategoryConfig {
  title: string;
  singular: string;
  description: string;
  hasParent: boolean;
  hasDescription: boolean;
  titlePlaceholder: string;
  slugPlaceholder: string;
}

const configs: Record<CmsCategoryResource, CmsCategoryConfig> = {
  "event-categories": {
    title: "Event Categories",
    singular: "Event category",
    description:
      "Organize event content with recoverable parent and child category records.",
    hasParent: true,
    hasDescription: false,
    titlePlaceholder: "e.g. Open houses",
    slugPlaceholder: "e.g. open-houses",
  },
  "news-categories": {
    title: "News Categories",
    singular: "News category",
    description:
      "Maintain the hierarchy used to classify HeyHomex news and market updates.",
    hasParent: true,
    hasDescription: false,
    titlePlaceholder: "e.g. Market updates",
    slugPlaceholder: "e.g. market-updates",
  },
  "portfolio-categories": {
    title: "Portfolio Categories",
    singular: "Portfolio category",
    description:
      "Manage descriptive categories for property stories and portfolio content.",
    hasParent: false,
    hasDescription: true,
    titlePlaceholder: "e.g. Residential highlights",
    slugPlaceholder: "e.g. residential-highlights",
  },
  "tutorial-categories": {
    title: "Tutorial Categories",
    singular: "Tutorial category",
    description:
      "Structure tutorial content into clear parent and child learning topics.",
    hasParent: true,
    hasDescription: false,
    titlePlaceholder: "e.g. Buying guides",
    slugPlaceholder: "e.g. buying-guides",
  },
};

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const emptyForm = {
  title: "",
  slug: "",
  description: "",
  parent_id: "",
  status: 0 as 0 | 1,
};

const readResponse = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string };
  return { payload, message: payload.message ?? fallback };
};

export function AdminCmsCategoriesManager({
  resource,
}: {
  resource: CmsCategoryResource;
}) {
  const config = configs[resource];
  const [items, setItems] = useState<AdminCmsCategoryItem[]>([]);
  const [parentOptions, setParentOptions] = useState<AdminCmsCategoryItem[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] = useState<AdminCmsCategoryItem | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<AdminCmsCategoryItem | null>(null);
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
      const response = await fetch(`/api/backend/admin/${resource}/all`, {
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
      const payload = (await response.json()) as AdminCmsCategoryListResponse & {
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

  const loadParentOptions = async (currentId?: string) => {
    if (!config.hasParent) return;
    try {
      const response = await fetch(`/api/backend/admin/${resource}/all`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          paginate: true,
          page: 1,
          length: 100,
          status: 1,
          trashed: "",
        }),
      });
      const payload = (await response.json()) as AdminCmsCategoryListResponse;
      if (!response.ok) throw new Error("Parent categories could not be loaded.");
      setParentOptions(
        payload.data.data.filter((item) => item.id !== currentId),
      );
    } catch {
      setParentOptions([]);
      setMessage("Parent categories could not be loaded.");
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setMessage("");
    setDialogOpen(true);
    void loadParentOptions();
  };

  const openEdit = (item: AdminCmsCategoryItem) => {
    setEditing(item);
    setForm({
      title: item.title,
      slug: item.slug,
      description: item.description ?? "",
      parent_id: item.parent_id ?? "",
      status: item.status,
    });
    setMessage("");
    setDialogOpen(true);
    void loadParentOptions(item.id);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const title = form.title.trim();
    const slug = form.slug.trim();
    const description = form.description.trim();
    if (!title || !slug || (config.hasDescription && !description)) {
      setMessage(
        config.hasDescription
          ? "Title, slug, and description are required."
          : "Title and slug are required.",
      );
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/backend/admin/${resource}${editing ? `/${editing.id}` : ""}`,
        {
          method: editing ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title,
            slug,
            ...(config.hasDescription ? { description } : {}),
            ...(config.hasParent
              ? { parent_id: form.parent_id || null }
              : {}),
            status: form.status,
          }),
        },
      );
      const result = await readResponse(
        response,
        `${config.singular} could not be saved.`,
      );
      if (!response.ok) throw new Error(result.message);
      const wasEditing = Boolean(editing);
      setDialogOpen(false);
      setEditing(null);
      if (!wasEditing && page !== 1) setPage(1);
      else await load();
      setMessage(
        wasEditing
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

  const restore = async (item: AdminCmsCategoryItem) => {
    setMessage("");
    try {
      const response = await fetch(
        `/api/backend/admin/${resource}/restore/${item.id}`,
        { method: "POST" },
      );
      const result = await readResponse(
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
      const response = await fetch(
        `/api/backend/admin/${resource}/${pendingDelete.id}`,
        { method: "DELETE" },
      );
      const result = await readResponse(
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
        eyebrow="CMS taxonomy"
        title={config.title}
        description={config.description}
        icon={FolderTree}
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
                <th>Title</th>
                {config.hasParent ? <th>Parent category</th> : null}
                <th>Slug</th>
                {config.hasDescription ? <th>Description</th> : null}
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const parent = item.parent ?? item.category;
                return (
                  <tr key={item.id}>
                    <td className="font-bold">{item.title}</td>
                    {config.hasParent ? (
                      <td>{parent?.title ?? "None"}</td>
                    ) : null}
                    <td>
                      <code className="rounded-md bg-[#f0f2f4] px-2 py-1 text-xs">
                        {item.slug}
                      </code>
                    </td>
                    {config.hasDescription ? (
                      <td className="max-w-sm text-sm text-[#66727d]">
                        {item.description}
                      </td>
                    ) : null}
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
                            aria-label={`Edit ${item.title}`}
                          >
                            <Pencil className="size-4" />
                          </button>
                        ) : null}
                        {permissions.delete ? (
                          <button
                            type="button"
                            onClick={() =>
                              trashed
                                ? void restore(item)
                                : setPendingDelete(item)
                            }
                            className="rounded-lg border border-[#dfe4e8] p-2"
                            aria-label={`${trashed ? "Restore" : "Delete"} ${item.title}`}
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
                );
              })}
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
          aria-labelledby="cms-category-dialog-title"
        >
          <form
            onSubmit={save}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="section-eyebrow">Category record</p>
                <h2
                  id="cms-category-dialog-title"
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
              Title
              <input
                autoFocus
                value={form.title}
                onChange={(event) =>
                  setForm((value) => ({ ...value, title: event.target.value }))
                }
                className="filter-control mt-2"
                placeholder={config.titlePlaceholder}
                maxLength={160}
              />
            </label>
            <label className="mt-4 block text-sm font-semibold">
              Slug
              <input
                value={form.slug}
                onChange={(event) =>
                  setForm((value) => ({ ...value, slug: event.target.value }))
                }
                className="filter-control mt-2"
                placeholder={config.slugPlaceholder}
                maxLength={120}
              />
            </label>
            {config.hasParent ? (
              <label className="mt-4 block text-sm font-semibold">
                Parent category
                <select
                  value={form.parent_id}
                  onChange={(event) =>
                    setForm((value) => ({
                      ...value,
                      parent_id: event.target.value,
                    }))
                  }
                  className="filter-control mt-2"
                >
                  <option value="">None</option>
                  {parentOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {config.hasDescription ? (
              <label className="mt-4 block text-sm font-semibold">
                Description
                <textarea
                  value={form.description}
                  onChange={(event) =>
                    setForm((value) => ({
                      ...value,
                      description: event.target.value,
                    }))
                  }
                  className="filter-control mt-2 min-h-28 resize-y"
                  placeholder="Describe how this portfolio category is used."
                  maxLength={2000}
                />
              </label>
            ) : null}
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
                  Publish this category for connected content workflows.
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
                {saving ? "Saving…" : "Save category"}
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
          aria-labelledby="cms-category-delete-title"
          aria-describedby="cms-category-delete-description"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">Confirm deletion</p>
            <h2
              id="cms-category-delete-title"
              className="mt-1 text-2xl font-bold"
            >
              Move {pendingDelete.title} to trash?
            </h2>
            <p
              id="cms-category-delete-description"
              className="mt-3 text-sm leading-6 text-[#66727d]"
            >
              The category remains recoverable from the trash filter. Existing
              child records keep their relationship.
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
