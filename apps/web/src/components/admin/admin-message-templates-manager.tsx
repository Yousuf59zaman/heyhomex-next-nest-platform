"use client";

import {
  Mail,
  MessageSquareText,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type {
  AdminEmailTemplate,
  AdminMessageTemplateItem,
  AdminMessageTemplateListResponse,
  AdminPermissions,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

type MessageTemplateResource = "email-templates" | "sms-templates";

const configs = {
  "email-templates": {
    title: "Email templates",
    singular: "Email template",
    eyebrow: "Email automation",
    description:
      "Manage reusable email subjects and bodies for transactional HeyHomex communication.",
  },
  "sms-templates": {
    title: "SMS templates",
    singular: "SMS template",
    eyebrow: "SMS automation",
    description:
      "Manage concise SMS messages and template slugs for operational HeyHomex alerts.",
  },
} as const;

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const emptyForm = {
  name: "",
  slug: "",
  email_subject: "",
  email_body: "",
  sms_body: "",
  status: 0 as 0 | 1,
};

const isEmailTemplate = (
  item: AdminMessageTemplateItem,
): item is AdminEmailTemplate => "email_body" in item;

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  return Array.isArray(payload.message)
    ? payload.message.join(" ")
    : (payload.message ?? fallback);
};

export function AdminMessageTemplatesManager({
  resource,
}: {
  resource: MessageTemplateResource;
}) {
  const config = configs[resource];
  const [items, setItems] = useState<AdminMessageTemplateItem[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] = useState<AdminMessageTemplateItem | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<AdminMessageTemplateItem | null>(null);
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
      const payload = (await response.json()) as
        | AdminMessageTemplateListResponse
        | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "message" in payload && payload.message
            ? payload.message
            : `${config.title} could not be loaded.`,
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

  const openEdit = (item: AdminMessageTemplateItem) => {
    setEditing(item);
    setForm(
      isEmailTemplate(item)
        ? {
            ...emptyForm,
            name: item.name,
            slug: item.slug,
            email_subject: item.email_subject,
            email_body: item.email_body,
            status: item.status,
          }
        : {
            ...emptyForm,
            name: item.name,
            slug: item.slug,
            sms_body: item.sms_body,
            status: item.status,
          },
    );
    clearFeedback();
    setDialogOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const shared = {
      name: form.name.trim(),
      slug: form.slug.trim().toLowerCase(),
      status: form.status,
    };
    const body =
      resource === "email-templates"
        ? {
            ...shared,
            email_subject: form.email_subject.trim(),
            email_body: form.email_body.trim(),
          }
        : { ...shared, sms_body: form.sms_body.trim() };
    const validShared =
      shared.name && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(shared.slug);
    const validBody =
      resource === "email-templates"
        ? form.email_subject.trim() && form.email_body.trim()
        : form.sms_body.trim();
    if (!validShared || !validBody) {
      setIsError(true);
      setMessage(
        resource === "email-templates"
          ? "Name, kebab-case slug, email subject, and email body are required."
          : "Name, kebab-case slug, and SMS body are required.",
      );
      return;
    }
    setSaving(true);
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/${resource}${editing ? `/${editing.id}` : ""}`,
        {
          method: editing ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, `${config.singular} could not be saved.`),
        );
      }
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
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : `${config.singular} could not be saved.`,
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
        `/api/backend/admin/${resource}/${pendingDelete.id}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(
            response,
            `${config.singular} could not be deleted.`,
          ),
        );
      }
      setPendingDelete(null);
      await load();
      setMessage(`${config.singular} moved to trash.`);
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : `${config.singular} could not be deleted.`,
      );
    } finally {
      setSaving(false);
    }
  };

  const restore = async (item: AdminMessageTemplateItem) => {
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/${resource}/restore/${item.id}`,
        { method: "POST" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(
            response,
            `${config.singular} could not be restored.`,
          ),
        );
      }
      await load();
      setMessage(`${config.singular} restored.`);
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : `${config.singular} could not be restored.`,
      );
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow={config.eyebrow}
        title={config.title}
        description={config.description}
        icon={resource === "email-templates" ? Mail : MessageSquareText}
        action={
          permissions.add && !trashed ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white"
            >
              <Plus className="size-4" /> Create template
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
              clearFeedback();
              setStatus(event.target.value);
              setPage(1);
            }}
            className="filter-control"
            aria-label={`Filter ${config.title.toLowerCase()} by status`}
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
          <table className="data-table min-w-[880px]">
            <thead>
              <tr>
                <th>Name</th>
                <th>Slug</th>
                <th>{resource === "email-templates" ? "Subject" : "Message"}</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="font-bold">{item.name}</td>
                  <td className="font-mono text-xs text-[#5b6670]">{item.slug}</td>
                  <td className="max-w-lg whitespace-normal text-[#5b6670]">
                    <p className="line-clamp-2">
                      {isEmailTemplate(item) ? item.email_subject : item.sms_body}
                    </p>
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
                          aria-label={`Restore ${item.name}`}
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
                    No {config.title.toLowerCase()} found.
                  </td>
                </tr>
              ) : null}
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#7b8793]">
                    Loading {config.title.toLowerCase()}…
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-[#edf0f2] px-4 py-4 text-sm text-[#66727d] sm:flex-row sm:items-center sm:justify-between">
          <span>
            {total} {config.title.toLowerCase()}
          </span>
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
        <MessageTemplateDialog
          resource={resource}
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
          aria-labelledby="message-template-delete-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">Confirm deletion</p>
            <h2
              id="message-template-delete-title"
              className="mt-1 text-2xl font-bold"
            >
              Move {pendingDelete.name} to trash?
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#66727d]">
              The template can be restored from the trash filter.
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

function MessageTemplateDialog({
  resource,
  editing,
  form,
  setForm,
  saving,
  onClose,
  onSubmit,
}: {
  resource: MessageTemplateResource;
  editing: AdminMessageTemplateItem | null;
  form: typeof emptyForm;
  setForm: React.Dispatch<React.SetStateAction<typeof emptyForm>>;
  saving: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent) => Promise<void>;
}) {
  const isEmail = resource === "email-templates";
  const setField = (field: keyof typeof emptyForm, value: string) =>
    setForm((current) => ({ ...current, [field]: value }));

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="message-template-dialog-title"
    >
      <form
        onSubmit={(event) => void onSubmit(event)}
        className="my-auto w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="section-eyebrow">
              {isEmail ? "Email automation" : "SMS automation"}
            </p>
            <h2
              id="message-template-dialog-title"
              className="mt-1 text-2xl font-bold"
            >
              {editing ? "Edit template" : "Create template"}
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

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Field
            label="Name"
            value={form.name}
            onChange={(value) => setField("name", value)}
            placeholder="Welcome message"
          />
          <Field
            label="Slug"
            value={form.slug}
            onChange={(value) => setField("slug", value)}
            placeholder="welcome-message"
          />
          {isEmail ? (
            <>
              <div className="sm:col-span-2">
                <Field
                  label="Email subject"
                  value={form.email_subject}
                  onChange={(value) => setField("email_subject", value)}
                  placeholder="Welcome {{first_name}}"
                />
              </div>
              <TemplateBodyField
                label="Email body"
                value={form.email_body}
                onChange={(value) => setField("email_body", value)}
                maxLength={30000}
              />
            </>
          ) : (
            <TemplateBodyField
              label="SMS body"
              value={form.sms_body}
              onChange={(value) => setField("sms_body", value)}
              maxLength={1600}
            />
          )}
          <label className="flex items-center gap-3 rounded-xl border border-[#dfe4e8] p-4 text-sm font-semibold sm:col-span-2">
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
            {saving ? "Saving…" : editing ? "Save changes" : "Create template"}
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

function TemplateBodyField({
  label,
  value,
  onChange,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
}) {
  return (
    <label className="block text-sm font-semibold sm:col-span-2">
      <span className="flex items-center justify-between gap-3">
        <span>{label}</span>
        <span className="text-xs font-normal text-[#7b8793]">
          {value.length.toLocaleString()} / {maxLength.toLocaleString()}
        </span>
      </span>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="filter-control mt-2 min-h-44 resize-y py-3"
        maxLength={maxLength}
        required
      />
      <span className="mt-2 block text-xs font-normal text-[#7b8793]">
        Template variables such as {"{{first_name}}"} remain unchanged.
      </span>
    </label>
  );
}
