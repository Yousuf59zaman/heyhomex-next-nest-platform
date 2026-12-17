"use client";

import {
  Check,
  Circle,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserRoundCog,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type {
  AdminCmsAuthClient,
  AdminCmsAuthClientListResponse,
  AdminPermissions,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

type ClientFilter = "all" | "active" | "inactive" | "trashed";

interface ClientForm {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
}

const emptyForm: ClientForm = {
  name: "",
  email: "",
  password: "",
  password_confirmation: "",
};

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  return Array.isArray(payload.message)
    ? payload.message.join(" ")
    : (payload.message ?? fallback);
};

export function AdminCmsAuthClientsManager() {
  const [items, setItems] = useState<AdminCmsAuthClient[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ClientFilter>("all");
  const [editing, setEditing] = useState<AdminCmsAuthClient | null>(null);
  const [form, setForm] = useState<ClientForm>(emptyForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<AdminCmsAuthClient | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const response = await fetch("/api/backend/admin/auth-client/all", {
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
        AdminCmsAuthClientListResponse | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "message" in payload && payload.message
            ? payload.message
            : "CMS auth clients could not be loaded.",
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
          : "CMS auth clients could not be loaded.",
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
    clearFeedback();
    setEditing(null);
    setForm(emptyForm);
    setShowPasswords(false);
    setDialogOpen(true);
  };

  const openEdit = (item: AdminCmsAuthClient) => {
    clearFeedback();
    setEditing(item);
    setForm({
      name: item.name,
      email: item.email,
      password: "",
      password_confirmation: "",
    });
    setShowPasswords(false);
    setDialogOpen(true);
  };

  const update = (field: keyof ClientForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const passwordChecks = useMemo(
    () => ({
      length: form.password.length >= 8 && form.password.length <= 72,
      lower: /[a-z]/.test(form.password),
      upper: /[A-Z]/.test(form.password),
      number: /\d/.test(form.password),
      match:
        form.password_confirmation.length > 0 &&
        form.password === form.password_confirmation,
    }),
    [form.password, form.password_confirmation],
  );

  const validate = () => {
    const name = form.name.replace(/\s+/g, " ").trim();
    if (name.length < 2) return "Name must contain at least two characters.";
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      return "Enter a valid email address.";
    }
    if (!Object.values(passwordChecks).every(Boolean)) {
      return "Complete every password requirement before saving.";
    }
    return "";
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    clearFeedback();
    const validationMessage = validate();
    if (validationMessage) {
      setIsError(true);
      setMessage(validationMessage);
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(
        editing
          ? `/api/backend/admin/auth-client/${editing.id}`
          : "/api/backend/admin/auth-client",
        {
          method: editing ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: form.name.replace(/\s+/g, " ").trim(),
            email: form.email.trim().toLowerCase(),
            password: form.password,
            password_confirmation: form.password_confirmation,
          }),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "CMS auth client could not be saved."),
        );
      }
      const wasEditing = Boolean(editing);
      setDialogOpen(false);
      setEditing(null);
      setForm(emptyForm);
      if (!wasEditing && page !== 1) setPage(1);
      else await load();
      setMessage(
        wasEditing
          ? "CMS auth client and password updated."
          : "CMS auth client created and ready to sign in.",
      );
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "CMS auth client could not be saved.",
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
        `/api/backend/admin/auth-client/${pendingDelete.id}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "CMS auth client could not be deleted."),
        );
      }
      setPendingDelete(null);
      await load();
      setMessage("CMS auth client moved to trash and sign-in access revoked.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "CMS auth client could not be deleted.",
      );
    } finally {
      setSaving(false);
    }
  };

  const restore = async (item: AdminCmsAuthClient) => {
    setSaving(true);
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/auth-client/restore/${item.id}`,
        { method: "POST" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "CMS auth client could not be restored."),
        );
      }
      await load();
      setMessage("CMS auth client restored and sign-in access reactivated.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "CMS auth client could not be restored.",
      );
    } finally {
      setSaving(false);
    }
  };

  const actionButtons = (item: AdminCmsAuthClient) =>
    filter === "trashed" ? (
      permissions.delete ? (
        <button
          type="button"
          disabled={saving}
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
            disabled={saving}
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
            disabled={saving}
            onClick={() => setPendingDelete(item)}
            className="icon-action text-red-600"
            aria-label={`Delete ${item.name}`}
          >
            <Trash2 className="size-4" />
          </button>
        ) : null}
      </>
    );

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Access control"
        title="CMS Auth Client"
        description="Create secure CMS-only accounts, rotate credentials, revoke access, and recover trashed clients without exposing passwords."
        icon={UserRoundCog}
        action={
          permissions.add && filter !== "trashed" ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white"
            >
              <Plus className="size-4" /> Add auth client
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
            <span className="sr-only">Search CMS auth clients</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="Search name or email…"
            />
          </label>
          <label>
            <span className="sr-only">CMS auth client status</span>
            <select
              value={filter}
              onChange={(event) => {
                clearFeedback();
                setPage(1);
                setFilter(event.target.value as ClientFilter);
              }}
              className="filter-control"
            >
              <option value="all">All clients</option>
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
        <div className="hidden overflow-x-auto md:block">
          <table className="data-table min-w-[760px]">
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Email</th>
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
                  <td className="font-bold text-[#1d1f23]">{item.name}</td>
                  <td className="text-[#66727d]">{item.email}</td>
                  <td>
                    <ClientStatus status={item.status} />
                  </td>
                  <td className="text-[#66727d]">
                    {new Date(item.updated_at).toLocaleDateString()}
                  </td>
                  <td>
                    <div className="flex justify-end gap-2">
                      {actionButtons(item)}
                    </div>
                  </td>
                </tr>
              ))}
              {loading || !items.length ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#7b8793]">
                    {loading
                      ? "Loading CMS auth clients…"
                      : "No CMS auth clients match the current filters."}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-[#edf0f2] md:hidden">
          {items.map((item) => (
            <article key={item.id} className="space-y-4 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-bold text-[#1d1f23]">
                    {item.name}
                  </h2>
                  <p className="mt-1 flex items-center gap-1.5 truncate text-sm text-[#66727d]">
                    <Mail className="size-3.5 shrink-0" /> {item.email}
                  </p>
                </div>
                <ClientStatus status={item.status} />
              </div>
              <div className="flex items-center justify-between border-t border-[#edf0f2] pt-3">
                <span className="text-xs text-[#7b8793]">
                  Updated {new Date(item.updated_at).toLocaleDateString()}
                </span>
                <div className="flex gap-2">{actionButtons(item)}</div>
              </div>
            </article>
          ))}
          {loading || !items.length ? (
            <p className="px-4 py-12 text-center text-sm text-[#7b8793]">
              {loading
                ? "Loading CMS auth clients…"
                : "No CMS auth clients match the current filters."}
            </p>
          ) : null}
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
        <ClientDialog
          editing={editing}
          form={form}
          passwordChecks={passwordChecks}
          showPasswords={showPasswords}
          saving={saving}
          errorMessage={isError ? message : ""}
          onUpdate={update}
          onTogglePasswords={() => setShowPasswords((value) => !value)}
          onClose={() => {
            if (!saving) setDialogOpen(false);
          }}
          onSubmit={save}
        />
      ) : null}

      {pendingDelete ? (
        <div
          className="fixed inset-0 z-[75] grid place-items-center bg-black/45 p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="auth-client-delete-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">
              Confirm access removal
            </p>
            <h2
              id="auth-client-delete-title"
              className="mt-1 text-2xl font-bold text-[#1d1f23]"
            >
              Move this auth client to trash?
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#66727d]">
              {pendingDelete.name} will be signed out and unable to log in. The
              account can be restored later without exposing its password.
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
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {saving ? "Removing…" : "Move to trash"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ClientStatus({ status }: { status: 0 | 1 }) {
  return (
    <span
      className={`status-badge whitespace-nowrap ${status === 1 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}
    >
      {status === 1 ? "Active" : "Inactive"}
    </span>
  );
}

function ClientDialog({
  editing,
  form,
  passwordChecks,
  showPasswords,
  saving,
  errorMessage,
  onUpdate,
  onTogglePasswords,
  onClose,
  onSubmit,
}: {
  editing: AdminCmsAuthClient | null;
  form: ClientForm;
  passwordChecks: Record<
    "length" | "lower" | "upper" | "number" | "match",
    boolean
  >;
  showPasswords: boolean;
  saving: boolean;
  errorMessage: string;
  onUpdate: (field: keyof ClientForm, value: string) => void;
  onTogglePasswords: () => void;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
}) {
  const checks = [
    ["length", "8–72 characters"],
    ["lower", "One lowercase letter"],
    ["upper", "One uppercase letter"],
    ["number", "One number"],
    ["match", "Passwords match"],
  ] as const;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-client-dialog-title"
    >
      <form
        onSubmit={onSubmit}
        className="max-h-[94vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:max-w-2xl sm:rounded-3xl"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#edf0f2] bg-white px-5 py-5 sm:px-7">
          <div>
            <p className="section-eyebrow text-[#7b61ff]">
              {editing ? "Credential rotation" : "CMS access"}
            </p>
            <h2
              id="auth-client-dialog-title"
              className="mt-1 text-2xl font-bold text-[#1d1f23]"
            >
              {editing ? "Edit Auth Client" : "Add Auth Client"}
            </h2>
            <p className="mt-1 text-sm text-[#66727d]">
              This account receives CMS Manager access only.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="icon-action shrink-0"
            aria-label="Close auth client form"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="space-y-6 p-5 sm:p-7">
          {errorMessage ? (
            <p
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              role="alert"
            >
              {errorMessage}
            </p>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" required>
              <input
                autoFocus
                value={form.name}
                onChange={(event) => onUpdate("name", event.target.value)}
                className="filter-control"
                autoComplete="name"
                minLength={2}
                maxLength={160}
                required
              />
            </Field>
            <Field label="Email" required>
              <input
                type="email"
                value={form.email}
                onChange={(event) => onUpdate("email", event.target.value)}
                className="filter-control"
                autoComplete="email"
                maxLength={254}
                required
              />
            </Field>
          </div>

          <section className="rounded-2xl border border-[#e3dfff] bg-[#faf9ff] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="flex items-center gap-2 text-sm font-bold text-[#312b4f]">
                  <KeyRound className="size-4 text-[#7b61ff]" />
                  {editing ? "New password required" : "Secure password"}
                </p>
                <p className="mt-1 text-xs leading-5 text-[#6e678a]">
                  Passwords are hashed server-side and never returned in this
                  interface.
                </p>
              </div>
              <button
                type="button"
                onClick={onTogglePasswords}
                className="icon-action shrink-0 text-[#6750e6]"
                aria-label={showPasswords ? "Hide passwords" : "Show passwords"}
              >
                {showPasswords ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label={editing ? "New password" : "Password"} required>
                <input
                  type={showPasswords ? "text" : "password"}
                  value={form.password}
                  onChange={(event) => onUpdate("password", event.target.value)}
                  className="filter-control"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required
                />
              </Field>
              <Field label="Confirm password" required>
                <input
                  type={showPasswords ? "text" : "password"}
                  value={form.password_confirmation}
                  onChange={(event) =>
                    onUpdate("password_confirmation", event.target.value)
                  }
                  className="filter-control"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required
                />
              </Field>
            </div>

            <ul className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
              {checks.map(([key, label]) => {
                const passed = passwordChecks[key];
                return (
                  <li
                    key={key}
                    className={`flex items-center gap-2 ${passed ? "text-emerald-700" : "text-[#746d89]"}`}
                  >
                    {passed ? (
                      <Check className="size-3.5" aria-hidden="true" />
                    ) : (
                      <Circle className="size-3.5" aria-hidden="true" />
                    )}
                    {label}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <div className="sticky bottom-0 flex flex-col-reverse gap-2 border-t border-[#edf0f2] bg-white px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="pagination-link"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#7b61ff] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {saving
              ? "Saving…"
              : editing
                ? "Update auth client"
                : "Create auth client"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-[#37414a]">
        {label}
        {required ? <span className="ml-1 text-red-500">*</span> : null}
      </span>
      {children}
    </label>
  );
}
