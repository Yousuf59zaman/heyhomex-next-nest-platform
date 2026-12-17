"use client";

import Link from "next/link";
import {
  KeyRound,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type {
  AdminPermissions,
  AdminRole,
  AdminRoleListResponse,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

type RoleFilter = "all" | "active" | "inactive" | "trashed";

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const emptyForm = { role_name: "", status: 1 as 0 | 1 };

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  return Array.isArray(payload.message)
    ? payload.message.join(" ")
    : (payload.message ?? fallback);
};

export function AdminRolesManager() {
  const [items, setItems] = useState<AdminRole[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<RoleFilter>("all");
  const [editing, setEditing] = useState<AdminRole | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<AdminRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const response = await fetch("/api/backend/admin/roles/all", {
        method: "POST",
        headers: { "content-type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          paginate: true,
          page,
          length: 10,
          search,
          status: filter === "active" ? 1 : filter === "inactive" ? 0 : "",
          trashed: filter === "trashed" ? "only" : "",
        }),
      });
      const payload = (await response.json()) as
        AdminRoleListResponse | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "message" in payload && payload.message
            ? payload.message
            : "Roles could not be loaded.",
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
        error instanceof Error ? error.message : "Roles could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [filter, page, search]);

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

  const openEdit = async (item: AdminRole) => {
    clearFeedback();
    setSaving(true);
    try {
      const response = await fetch(`/api/backend/admin/roles/${item.id}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        data?: AdminRole;
        message?: string;
      };
      if (!response.ok || !payload.data) {
        throw new Error(payload.message ?? "Role could not be loaded.");
      }
      setEditing(payload.data);
      setForm({
        role_name: payload.data.role_name,
        status: payload.data.status,
      });
      setDialogOpen(true);
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Role could not be loaded.",
      );
    } finally {
      setSaving(false);
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const roleName = form.role_name.replace(/\s+/g, " ").trim();
    if (!roleName) {
      setIsError(true);
      setMessage("Role name is required.");
      return;
    }
    setSaving(true);
    clearFeedback();
    try {
      const response = await fetch(
        editing
          ? `/api/backend/admin/roles/${editing.id}`
          : "/api/backend/admin/roles",
        {
          method: editing ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ role_name: roleName, status: form.status }),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Role could not be saved."),
        );
      }
      const wasEditing = Boolean(editing);
      setDialogOpen(false);
      setEditing(null);
      if (!wasEditing && page !== 1) setPage(1);
      else await load();
      setMessage(wasEditing ? "Role updated." : "Role created.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Role could not be saved.",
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
        `/api/backend/admin/roles/${pendingDelete.id}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Role could not be deleted."),
        );
      }
      setPendingDelete(null);
      await load();
      setMessage("Role moved to trash.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Role could not be deleted.",
      );
    } finally {
      setSaving(false);
    }
  };

  const restore = async (item: AdminRole) => {
    setSaving(true);
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/roles/restore/${item.id}`,
        { method: "POST" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Role could not be restored."),
        );
      }
      await load();
      setMessage("Role restored and activated.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Role could not be restored.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Access control"
        title="Roles"
        description="Create back-office roles, control their status, recover trashed records, and configure module-level permissions."
        icon={ShieldCheck}
        action={
          permissions.add && filter !== "trashed" ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white"
            >
              <Plus className="size-4" /> Create role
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
          className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_220px_auto]"
        >
          <label className="relative">
            <span className="sr-only">Search roles</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="Search role name…"
            />
          </label>
          <label>
            <span className="sr-only">Role status</span>
            <select
              value={filter}
              onChange={(event) => {
                clearFeedback();
                setPage(1);
                setFilter(event.target.value as RoleFilter);
              }}
              className="filter-control"
            >
              <option value="all">All roles</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="trashed">Trash</option>
            </select>
          </label>
          <button
            type="submit"
            className="rounded-xl bg-[#1d1f23] px-5 py-3 text-sm font-semibold text-white"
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
          <table className="data-table min-w-[760px]">
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Status</th>
                <th>Updated</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={item.id}>
                  <td className="text-[#7b8793]">
                    {(page - 1) * 10 + index + 1}
                  </td>
                  <td className="font-bold">{item.role_name}</td>
                  <td>
                    <span
                      className={`status-badge ${item.status === 1 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}
                    >
                      {item.status === 1 ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="text-[#66727d]">
                    {new Date(item.updated_at).toLocaleDateString()}
                  </td>
                  <td>
                    <div className="flex justify-end gap-2">
                      {filter === "trashed" ? (
                        permissions.delete ? (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void restore(item)}
                            className="icon-action text-emerald-700"
                            aria-label={`Restore ${item.role_name}`}
                          >
                            <RotateCcw className="size-4" />
                          </button>
                        ) : null
                      ) : (
                        <>
                          {permissions.edit ? (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void openEdit(item)}
                              className="icon-action"
                              aria-label={`Edit ${item.role_name}`}
                            >
                              <Pencil className="size-4" />
                            </button>
                          ) : null}
                          <Link
                            href={`/admin-panel/role/${item.id}`}
                            className="icon-action text-[#6750e6]"
                            aria-label={`Configure permissions for ${item.role_name}`}
                          >
                            <KeyRound className="size-4" />
                          </Link>
                          {permissions.delete ? (
                            <button
                              type="button"
                              onClick={() => setPendingDelete(item)}
                              className="icon-action text-red-600"
                              aria-label={`Delete ${item.role_name}`}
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
                    No roles match the current filters.
                  </td>
                </tr>
              ) : null}
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#7b8793]">
                    Loading roles…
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
        <RoleDialog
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
          aria-labelledby="role-delete-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">Confirm deletion</p>
            <h2 id="role-delete-title" className="mt-1 text-2xl font-bold">
              Move this role to trash?
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#66727d]">
              {pendingDelete.role_name} can be restored later. Roles assigned to
              users are protected from deletion.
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

function RoleDialog({
  editing,
  form,
  setForm,
  saving,
  onClose,
  onSubmit,
}: {
  editing: AdminRole | null;
  form: typeof emptyForm;
  setForm: React.Dispatch<React.SetStateAction<typeof emptyForm>>;
  saving: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent) => Promise<void>;
}) {
  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="role-dialog-title"
    >
      <form
        onSubmit={(event) => void onSubmit(event)}
        className="my-auto w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="section-eyebrow">Access control</p>
            <h2 id="role-dialog-title" className="mt-1 text-2xl font-bold">
              {editing ? "Edit role" : "Create role"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="icon-action"
            aria-label="Close role dialog"
          >
            <X className="size-5" />
          </button>
        </div>
        <label className="mt-6 block text-sm font-semibold">
          Name
          <input
            autoFocus
            required
            maxLength={120}
            value={form.role_name}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                role_name: event.target.value,
              }))
            }
            className="filter-control mt-2"
            placeholder="Content editor"
          />
        </label>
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
              Allow administrators to assign this role.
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
            {saving ? "Saving…" : editing ? "Update role" : "Create role"}
          </button>
        </div>
      </form>
    </div>
  );
}
