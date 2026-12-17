"use client";

import {
  FileClock,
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
  AdminReleaseNote,
  AdminReleaseNoteListResponse,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const emptyForm = {
  title: "",
  version_name: "",
  slug: "",
  details: "",
  status: 0 as 0 | 1,
};

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  return Array.isArray(payload.message)
    ? payload.message.join(" ")
    : (payload.message ?? fallback);
};

export function AdminReleaseNotesManager() {
  const [items, setItems] = useState<AdminReleaseNote[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] = useState<AdminReleaseNote | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<AdminReleaseNote | null>(null);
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
      const response = await fetch("/api/backend/admin/release-notes/all", {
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
      const payload = (await response.json()) as
        | AdminReleaseNoteListResponse
        | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "message" in payload && payload.message
            ? payload.message
            : "Release notes could not be loaded.",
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
          : "Release notes could not be loaded.",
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

  const openEdit = (item: AdminReleaseNote) => {
    setEditing(item);
    setForm({
      title: item.title,
      version_name: item.version_name,
      slug: item.slug,
      details: item.details,
      status: item.status,
    });
    clearFeedback();
    setDialogOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const body = {
      title: form.title.trim(),
      version_name: form.version_name.trim(),
      slug: form.slug.trim().toLowerCase(),
      details: form.details.trim(),
      status: form.status,
    };
    if (
      !body.title ||
      !body.version_name ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(body.slug) ||
      !body.details
    ) {
      setIsError(true);
      setMessage(
        "Title, version name, kebab-case slug, and release details are required.",
      );
      return;
    }
    setSaving(true);
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/release-notes${editing ? `/${editing.id}` : ""}`,
        {
          method: editing ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Release note could not be saved."),
        );
      }
      const wasEditing = Boolean(editing);
      setDialogOpen(false);
      setEditing(null);
      if (!wasEditing && page !== 1) setPage(1);
      else await load();
      setMessage(
        wasEditing ? "Release note updated." : "Release note created.",
      );
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Release note could not be saved.",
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
        `/api/backend/admin/release-notes/${pendingDelete.id}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Release note could not be deleted."),
        );
      }
      setPendingDelete(null);
      await load();
      setMessage("Release note moved to trash.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Release note could not be deleted.",
      );
    } finally {
      setSaving(false);
    }
  };

  const restore = async (item: AdminReleaseNote) => {
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/release-notes/restore/${item.id}`,
        { method: "POST" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Release note could not be restored."),
        );
      }
      await load();
      setMessage("Release note restored.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Release note could not be restored.",
      );
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Product communication"
        title="Release notes"
        description="Publish versioned product updates with searchable details, visibility controls, and recoverable history."
        icon={FileClock}
        action={
          permissions.add && !trashed ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white"
            >
              <Plus className="size-4" /> Create release note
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
          className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_160px_150px_auto]"
        >
          <label className="relative">
            <span className="sr-only">Search release notes</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="Search release notes…"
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
            aria-label="Filter release notes by status"
          >
            <option value="">All status</option>
            <option value="1">Active</option>
            <option value="0">Inactive</option>
          </select>
          <button
            type="button"
            onClick={() => {
              clearFeedback();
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
          <table className="data-table min-w-[900px]">
            <thead>
              <tr>
                <th>Title</th>
                <th>Version name</th>
                <th>Slug</th>
                <th>Details</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="font-bold">{item.title}</td>
                  <td>
                    <span className="rounded-lg bg-[#f0edff] px-2.5 py-1 font-mono text-xs font-bold text-[#654ae2]">
                      {item.version_name}
                    </span>
                  </td>
                  <td className="font-mono text-xs text-[#5b6670]">{item.slug}</td>
                  <td className="max-w-md whitespace-normal text-[#5b6670]">
                    <p className="line-clamp-2">{item.details}</p>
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
                      {trashed ? (
                        <button
                          type="button"
                          onClick={() => void restore(item)}
                          className="icon-action"
                          aria-label={`Restore ${item.title}`}
                        >
                          <RotateCcw className="size-4" />
                        </button>
                      ) : (
                        <>
                          {permissions.edit ? (
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              className="icon-action"
                              aria-label={`Edit ${item.title}`}
                            >
                              <Pencil className="size-4" />
                            </button>
                          ) : null}
                          {permissions.delete ? (
                            <button
                              type="button"
                              onClick={() => setPendingDelete(item)}
                              className="icon-action text-red-600"
                              aria-label={`Move ${item.title} to trash`}
                            >
                              <Trash2 className="size-4" />
                            </button>
                          ) : null}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && !items.length ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#7b8793]">
                    No release notes found.
                  </td>
                </tr>
              ) : null}
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#7b8793]">
                    Loading release notes…
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-[#edf0f2] px-4 py-4 text-sm text-[#66727d] sm:flex-row sm:items-center sm:justify-between">
          <span>{total} release notes</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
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
              onClick={() => setPage((value) => value + 1)}
              className="pagination-link disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {dialogOpen ? (
        <ReleaseNoteDialog
          editing={editing}
          form={form}
          setForm={setForm}
          saving={saving}
          onClose={() => setDialogOpen(false)}
          onSubmit={save}
        />
      ) : null}

      {pendingDelete ? (
        <div
          className="fixed inset-0 z-[75] grid place-items-center bg-black/45 p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="release-note-delete-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">Confirm deletion</p>
            <h2 id="release-note-delete-title" className="mt-1 text-2xl font-bold">
              Move {pendingDelete.title} to trash?
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#66727d]">
              The release note can be restored from the trash filter.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="pagination-link"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void remove()}
                className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {saving ? "Deleting…" : "Move to trash"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ReleaseNoteDialog({
  editing,
  form,
  setForm,
  saving,
  onClose,
  onSubmit,
}: {
  editing: AdminReleaseNote | null;
  form: typeof emptyForm;
  setForm: React.Dispatch<React.SetStateAction<typeof emptyForm>>;
  saving: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent) => Promise<void>;
}) {
  const setField = (field: keyof typeof emptyForm, value: string) =>
    setForm((current) => ({ ...current, [field]: value }));

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="release-note-dialog-title"
    >
      <form
        onSubmit={(event) => void onSubmit(event)}
        className="my-auto w-full max-w-3xl rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="section-eyebrow">Product update</p>
            <h2 id="release-note-dialog-title" className="mt-1 text-2xl font-bold">
              {editing ? "Edit release note" : "Create release note"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="icon-action"
            aria-label="Close dialog"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <Field
            label="Title"
            value={form.title}
            onChange={(value) => setField("title", value)}
            placeholder="Release title"
          />
          <Field
            label="Version name"
            value={form.version_name}
            onChange={(value) => setField("version_name", value)}
            placeholder="v1.0.0"
          />
          <Field
            label="Slug"
            value={form.slug}
            onChange={(value) => setField("slug", value)}
            placeholder="version-1-0-0"
          />
          <label className="block text-sm font-semibold sm:col-span-3">
            Details
            <textarea
              value={form.details}
              onChange={(event) => setField("details", event.target.value)}
              className="filter-control mt-2 min-h-56 resize-y py-3"
              maxLength={20000}
              required
            />
          </label>
          <label className="flex items-center gap-3 rounded-xl border border-[#dfe4e8] p-4 text-sm font-semibold sm:col-span-3">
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
            Active
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="pagination-link">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            {saving ? "Saving…" : editing ? "Save changes" : "Create release note"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="filter-control mt-2"
        placeholder={placeholder}
        required
      />
    </label>
  );
}
