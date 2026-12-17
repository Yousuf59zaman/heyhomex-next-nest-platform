"use client";

import {
  GripVertical,
  MenuSquare,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type {
  AdminFrontendMenuPosition,
  AdminFrontendMenuPositionListResponse,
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
  slug: "",
  serials: "",
  status: 0 as 0 | 1,
};

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  return Array.isArray(payload.message)
    ? payload.message.join(" ")
    : (payload.message ?? fallback);
};

export function AdminFrontendMenuPositionsManager() {
  const [items, setItems] = useState<AdminFrontendMenuPosition[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] =
    useState<AdminFrontendMenuPosition | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<AdminFrontendMenuPosition | null>(null);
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
      const response = await fetch("/api/backend/admin/positions/all", {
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
        | AdminFrontendMenuPositionListResponse
        | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "message" in payload && payload.message
            ? payload.message
            : "Frontend menu positions could not be loaded.",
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
          : "Frontend menu positions could not be loaded.",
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

  const openEdit = (item: AdminFrontendMenuPosition) => {
    setEditing(item);
    setForm({
      name: item.name,
      slug: item.slug,
      serials: String(item.serials),
      status: item.status,
    });
    clearFeedback();
    setDialogOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const body = {
      name: form.name.trim(),
      slug: form.slug.trim().toLowerCase(),
      serials: Number(form.serials),
      status: form.status,
    };
    if (
      !body.name ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(body.slug) ||
      !Number.isInteger(body.serials) ||
      body.serials < 1 ||
      body.serials > 10000
    ) {
      setIsError(true);
      setMessage(
        "Name, kebab-case slug, and a serial number from 1 to 10,000 are required.",
      );
      return;
    }
    setSaving(true);
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/positions${editing ? `/${editing.id}` : ""}`,
        {
          method: editing ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Menu position could not be saved."),
        );
      }
      const wasEditing = Boolean(editing);
      setDialogOpen(false);
      setEditing(null);
      if (!wasEditing && page !== 1) setPage(1);
      else await load();
      setMessage(
        wasEditing ? "Menu position updated." : "Menu position created.",
      );
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Menu position could not be saved.",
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
        `/api/backend/admin/positions/${pendingDelete.id}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Menu position could not be deleted."),
        );
      }
      setPendingDelete(null);
      if (items.length === 1 && page > 1) setPage((value) => value - 1);
      else await load();
      setMessage("Menu position moved to trash.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Menu position could not be deleted.",
      );
    } finally {
      setSaving(false);
    }
  };

  const restore = async (item: AdminFrontendMenuPosition) => {
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/positions/restore/${item.id}`,
        { method: "POST" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Menu position could not be restored."),
        );
      }
      if (items.length === 1 && page > 1) setPage((value) => value - 1);
      else await load();
      setMessage("Menu position restored.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Menu position could not be restored.",
      );
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Navigation configuration"
        title="Frontend menu positions"
        description="Define reusable frontend menu regions, stable slugs, and their display order before assigning navigation items."
        icon={MenuSquare}
        action={
          permissions.add && !trashed ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white"
            >
              <Plus className="size-4" /> Create position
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
          className="grid gap-3 md:grid-cols-[minmax(240px,1fr)_170px_160px_auto]"
        >
          <label className="relative">
            <span className="sr-only">Search frontend menu positions</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="Search name or slug…"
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
            aria-label="Filter menu positions by status"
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
            role={isError ? "alert" : "status"}
            className={`mt-3 text-sm ${isError ? "text-red-600" : "text-[#5b6670]"}`}
          >
            {message}
          </p>
        ) : null}
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[760px]">
            <thead>
              <tr>
                <th>Name</th>
                <th>Slug</th>
                <th>Serials</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="font-bold">{item.name}</td>
                  <td className="font-mono text-xs text-[#5b6670]">
                    {item.slug}
                  </td>
                  <td>
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <GripVertical className="size-4 text-[#8b96a0]" />
                      {item.serials}
                    </span>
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
                        permissions.delete ? (
                          <button
                            type="button"
                            onClick={() => void restore(item)}
                            className="icon-action text-emerald-700"
                            aria-label={`Restore ${item.name}`}
                          >
                            <RotateCcw className="size-4" />
                          </button>
                        ) : null
                      ) : (
                        <>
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
                              aria-label={`Move ${item.name} to trash`}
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
                  <td colSpan={5} className="py-12 text-center text-[#7b8793]">
                    No frontend menu positions match the current filters.
                  </td>
                </tr>
              ) : null}
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#7b8793]">
                    Loading frontend menu positions…
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-[#edf0f2] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-[#7b8793]">
            {total} total · Page {page} of {Math.max(lastPage, 1)}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((value) => value - 1)}
              className="pagination-link disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= lastPage || loading}
              onClick={() => setPage((value) => value + 1)}
              className="pagination-link disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {dialogOpen ? (
        <PositionDialog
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
          aria-labelledby="menu-position-delete-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">Confirm deletion</p>
            <h2
              id="menu-position-delete-title"
              className="mt-1 text-2xl font-bold"
            >
              Move {pendingDelete.name} to trash?
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#66727d]">
              The position can be restored from the trash filter.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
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
                {saving ? "Moving…" : "Move to trash"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PositionDialog({
  editing,
  form,
  setForm,
  saving,
  onClose,
  onSubmit,
}: {
  editing: AdminFrontendMenuPosition | null;
  form: typeof emptyForm;
  setForm: React.Dispatch<React.SetStateAction<typeof emptyForm>>;
  saving: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent) => Promise<void>;
}) {
  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="menu-position-dialog-title"
    >
      <form
        onSubmit={(event) => void onSubmit(event)}
        className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="section-eyebrow">Frontend navigation region</p>
            <h2 id="menu-position-dialog-title" className="mt-1 text-2xl font-bold">
              {editing ? "Edit position" : "Create position"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="icon-action"
            aria-label="Close position dialog"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Field
            label="Name"
            value={form.name}
            onChange={(value) =>
              setForm((current) => ({ ...current, name: value }))
            }
            placeholder="Primary navigation"
          />
          <Field
            label="Slug"
            value={form.slug}
            onChange={(value) =>
              setForm((current) => ({ ...current, slug: value }))
            }
            placeholder="primary-navigation"
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
          />
          <Field
            label="Serials"
            value={form.serials}
            onChange={(value) =>
              setForm((current) => ({ ...current, serials: value }))
            }
            placeholder="1"
            type="number"
          />
        </div>
        <label className="mt-4 flex items-center gap-3 rounded-xl border border-[#dfe4e8] p-4">
          <input
            type="checkbox"
            checked={form.status === 1}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                status: event.target.checked ? 1 : 0,
              }))
            }
            className="size-4"
          />
          <span>
            <b className="block text-sm">Active</b>
            <span className="text-xs text-[#7b8793]">
              Make this region available to menu setup workflows.
            </span>
          </span>
        </label>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="pagination-link">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save position"}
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
  pattern,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  pattern?: string;
  type?: "text" | "number";
}) {
  return (
    <label className="text-sm font-semibold">
      {label}
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="filter-control mt-2"
        placeholder={placeholder}
        pattern={pattern}
        min={type === "number" ? 1 : undefined}
        max={type === "number" ? 10000 : undefined}
        maxLength={type === "text" ? 180 : undefined}
        required
      />
    </label>
  );
}
