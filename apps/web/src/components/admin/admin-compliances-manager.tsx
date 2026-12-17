"use client";

import {
  ArrowDown,
  ArrowUp,
  BadgeDollarSign,
  FileCheck2,
  ImageIcon,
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
  AdminCompliance,
  AdminComplianceListResponse,
  AdminPermissions,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

type ComplianceFilter = "all" | "active" | "inactive" | "trashed";

interface DetailForm {
  key: string;
  title: string;
  details: string;
  price: string;
  status: boolean;
}

interface ComplianceForm {
  images: string;
  description: string;
  title: string;
  slug: string;
  totalPrice: string;
  icon: string;
  color: string;
  status: boolean;
  details: DetailForm[];
}

const emptyForm: ComplianceForm = {
  images: "",
  description: "",
  title: "",
  slug: "",
  totalPrice: "",
  icon: "fas fa-upload",
  color: "0077ff",
  status: false,
  details: [],
};

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const newDetail = (): DetailForm => ({
  key: crypto.randomUUID(),
  title: "",
  details: "",
  price: "",
  status: false,
});

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  return Array.isArray(payload.message)
    ? payload.message.join(" ")
    : (payload.message ?? fallback);
};

const toForm = (item: AdminCompliance): ComplianceForm => ({
  images: item.images,
  description: item.description,
  title: item.title,
  slug: item.slug,
  totalPrice: String(item.totalPrice),
  icon: item.icon,
  color: item.color,
  status: item.status === 1,
  details: item.details.map((detail, index) => ({
    key: detail.id ?? `${item.id}-${index}`,
    title: detail.title,
    details: detail.details,
    price: String(detail.price),
    status: detail.status === 1,
  })),
});

export function AdminCompliancesManager() {
  const [items, setItems] = useState<AdminCompliance[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ComplianceFilter>("all");
  const [editing, setEditing] = useState<AdminCompliance | null>(null);
  const [form, setForm] = useState<ComplianceForm>(emptyForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<AdminCompliance | null>(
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
      const response = await fetch("/api/backend/admin/compliances/all", {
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
        AdminComplianceListResponse | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "message" in payload && payload.message
            ? payload.message
            : "Compliances could not be loaded.",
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
          : "Compliances could not be loaded.",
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
    setForm({ ...emptyForm, details: [] });
    setDialogOpen(true);
  };

  const openEdit = (item: AdminCompliance) => {
    clearFeedback();
    setEditing(item);
    setForm(toForm(item));
    setDialogOpen(true);
  };

  const update = <K extends keyof ComplianceForm>(
    field: K,
    value: ComplianceForm[K],
  ) => setForm((current) => ({ ...current, [field]: value }));

  const updateDetail = <K extends keyof DetailForm>(
    index: number,
    field: K,
    value: DetailForm[K],
  ) =>
    setForm((current) => ({
      ...current,
      details: current.details.map((detail, detailIndex) =>
        detailIndex === index ? { ...detail, [field]: value } : detail,
      ),
    }));

  const moveDetail = (from: number, to: number) => {
    setForm((current) => {
      if (to < 0 || to >= current.details.length) return current;
      const details = [...current.details];
      const [moved] = details.splice(from, 1);
      details.splice(to, 0, moved);
      return { ...current, details };
    });
  };

  const validate = () => {
    if (!form.images.trim()) return "Image URL or public path is required.";
    if (form.description.trim().length < 5) {
      return "Description must contain at least five characters.";
    }
    if (form.title.trim().length < 2) return "Title is required.";
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug.trim())) {
      return "Slug must use lowercase letters, numbers, and hyphens only.";
    }
    if (!(Number(form.totalPrice) > 0)) {
      return "Total price must be greater than zero.";
    }
    if (!form.icon.trim()) return "Icon class is required.";
    if (!/^[0-9a-fA-F]{6}$/.test(form.color)) {
      return "Choose a valid six-character icon color.";
    }
    if (form.details.some((detail) => detail.title.trim().length < 2)) {
      return "Every detail row needs a title of at least two characters.";
    }
    if (
      form.details.some(
        (detail) => detail.price.trim() && Number(detail.price) < 0,
      )
    ) {
      return "Detail prices cannot be negative.";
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
          ? `/api/backend/admin/compliances/${editing.id}`
          : "/api/backend/admin/compliances",
        {
          method: editing ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            images: form.images.trim(),
            description: form.description.trim(),
            title: form.title.replace(/\s+/g, " ").trim(),
            slug: form.slug.trim(),
            totalPrice: Number(form.totalPrice),
            icon: form.icon.trim(),
            color: form.color.toLowerCase(),
            status: form.status ? 1 : 0,
            details: form.details.map((detail) => ({
              title: detail.title.replace(/\s+/g, " ").trim(),
              details: detail.details.trim(),
              price: detail.price.trim() ? Number(detail.price) : 0,
              status: detail.status ? 1 : 0,
            })),
          }),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Compliance could not be saved."),
        );
      }
      const wasEditing = Boolean(editing);
      setDialogOpen(false);
      setEditing(null);
      setForm({ ...emptyForm, details: [] });
      if (!wasEditing && page !== 1) setPage(1);
      else await load();
      setMessage(wasEditing ? "Compliance updated." : "Compliance created.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Compliance could not be saved.",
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
        `/api/backend/admin/compliances/${pendingDelete.id}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Compliance could not be deleted."),
        );
      }
      setPendingDelete(null);
      await load();
      setMessage("Compliance moved to trash.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Compliance could not be deleted.",
      );
    } finally {
      setSaving(false);
    }
  };

  const restore = async (item: AdminCompliance) => {
    setSaving(true);
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/compliances/restore/${item.id}`,
        { method: "POST" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Compliance could not be restored."),
        );
      }
      await load();
      setMessage("Compliance restored.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Compliance could not be restored.",
      );
    } finally {
      setSaving(false);
    }
  };

  const actionButtons = (item: AdminCompliance) =>
    filter === "trashed" ? (
      permissions.delete ? (
        <button
          type="button"
          disabled={saving}
          onClick={() => void restore(item)}
          className="icon-action text-emerald-700"
          aria-label={`Restore ${item.title}`}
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
            aria-label={`Edit ${item.title}`}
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
            aria-label={`Delete ${item.title}`}
          >
            <Trash2 className="size-4" />
          </button>
        ) : null}
      </>
    );

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Service governance"
        title="Compliances"
        description="Manage compliance services, pricing, visual identity, and ordered review details through the source workflow."
        icon={ShieldCheck}
        action={
          permissions.add && filter !== "trashed" ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white"
            >
              <Plus className="size-4" /> Create compliance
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
            <span className="sr-only">Search compliances</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="Search title, description, or detail…"
            />
          </label>
          <label>
            <span className="sr-only">Compliance status</span>
            <select
              value={filter}
              onChange={(event) => {
                clearFeedback();
                setPage(1);
                setFilter(event.target.value as ComplianceFilter);
              }}
              className="filter-control"
            >
              <option value="all">All compliances</option>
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
          <table className="data-table min-w-[900px]">
            <thead>
              <tr>
                <th>Compliance</th>
                <th>Price</th>
                <th>Details</th>
                <th>Status</th>
                <th>Updated</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="flex min-w-[320px] items-center gap-3">
                      <ComplianceImage item={item} />
                      <div className="min-w-0">
                        <p className="font-bold text-[#1d1f23]">{item.title}</p>
                        <p className="mt-1 line-clamp-2 max-w-md text-xs leading-5 text-[#66727d]">
                          {item.description}
                        </p>
                        <p className="mt-1 text-[11px] text-[#8a949d]">
                          /{item.slug}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="font-bold text-[#342a67]">
                    ${item.totalPrice.toFixed(2)}
                  </td>
                  <td className="text-[#66727d]">
                    {item.details.length} row
                    {item.details.length === 1 ? "" : "s"}
                  </td>
                  <td>
                    <ComplianceStatus status={item.status} />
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
                      ? "Loading compliances…"
                      : "No compliances match the current filters."}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-[#edf0f2] md:hidden">
          {items.map((item) => (
            <article key={item.id} className="space-y-4 p-4">
              <div className="flex gap-3">
                <ComplianceImage item={item} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-bold text-[#1d1f23]">{item.title}</h2>
                    <ComplianceStatus status={item.status} />
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#66727d]">
                    {item.description}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#f7f6fb] p-3 text-xs">
                <span className="text-[#7b8793]">Total price</span>
                <span className="text-right font-bold text-[#342a67]">
                  ${item.totalPrice.toFixed(2)}
                </span>
                <span className="text-[#7b8793]">Detail rows</span>
                <span className="text-right font-bold">
                  {item.details.length}
                </span>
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
                ? "Loading compliances…"
                : "No compliances match the current filters."}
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
        <ComplianceDialog
          editing={editing}
          form={form}
          saving={saving}
          errorMessage={isError ? message : ""}
          onUpdate={update}
          onUpdateDetail={updateDetail}
          onAddDetail={() =>
            setForm((current) => ({
              ...current,
              details: [...current.details, newDetail()],
            }))
          }
          onRemoveDetail={(index) =>
            setForm((current) => ({
              ...current,
              details: current.details.filter(
                (_, detailIndex) => detailIndex !== index,
              ),
            }))
          }
          onMoveDetail={moveDetail}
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
          aria-labelledby="compliance-delete-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">Confirm deletion</p>
            <h2
              id="compliance-delete-title"
              className="mt-1 text-2xl font-bold text-[#1d1f23]"
            >
              Move this compliance to trash?
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#66727d]">
              {pendingDelete.title} and its {pendingDelete.details.length}{" "}
              detail rows will be hidden until the compliance is restored.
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
                {saving ? "Moving…" : "Move to trash"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ComplianceImage({ item }: { item: AdminCompliance }) {
  return (
    <div className="relative size-20 shrink-0 overflow-hidden rounded-xl border border-[#e4e7ea] bg-[#f3f1ff]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={item.images || "/svg/not-found-img.svg"}
        alt={`${item.title} compliance`}
        className="h-full w-full object-cover"
      />
      <span
        className="absolute bottom-1 right-1 grid size-6 place-items-center rounded-lg border border-white/70 bg-white/90"
        style={{ color: `#${item.color}` }}
        title={item.icon}
      >
        <FileCheck2 className="size-3.5" />
      </span>
    </div>
  );
}

function ComplianceStatus({ status }: { status: 0 | 1 }) {
  return (
    <span
      className={`status-badge whitespace-nowrap ${status === 1 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}
    >
      {status === 1 ? "Active" : "Inactive"}
    </span>
  );
}

function ComplianceDialog({
  editing,
  form,
  saving,
  errorMessage,
  onUpdate,
  onUpdateDetail,
  onAddDetail,
  onRemoveDetail,
  onMoveDetail,
  onClose,
  onSubmit,
}: {
  editing: AdminCompliance | null;
  form: ComplianceForm;
  saving: boolean;
  errorMessage: string;
  onUpdate: <K extends keyof ComplianceForm>(
    field: K,
    value: ComplianceForm[K],
  ) => void;
  onUpdateDetail: <K extends keyof DetailForm>(
    index: number,
    field: K,
    value: DetailForm[K],
  ) => void;
  onAddDetail: () => void;
  onRemoveDetail: (index: number) => void;
  onMoveDetail: (from: number, to: number) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
}) {
  const previewSource = form.images.trim() || "/svg/not-found-img.svg";

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compliance-dialog-title"
    >
      <form
        onSubmit={onSubmit}
        className="max-h-[96vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:max-w-5xl sm:rounded-3xl"
      >
        <div className="sticky top-0 z-20 flex items-start justify-between gap-4 border-b border-[#edf0f2] bg-white px-5 py-5 sm:px-7">
          <div>
            <p className="section-eyebrow text-[#7b61ff]">Service governance</p>
            <h2
              id="compliance-dialog-title"
              className="mt-1 text-2xl font-bold text-[#1d1f23]"
            >
              {editing ? "Edit Compliance" : "Create Compliance"}
            </h2>
            <p className="mt-1 text-sm text-[#66727d]">
              Configure the service card and its ordered price details.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="icon-action shrink-0"
            aria-label="Close compliance form"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="space-y-7 p-5 sm:p-7">
          {errorMessage ? (
            <p
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              role="alert"
            >
              {errorMessage}
            </p>
          ) : null}

          <section className="grid gap-5 lg:grid-cols-[220px_1fr]">
            <div className="space-y-3">
              <p className="text-sm font-bold text-[#37414a]">Image preview</p>
              <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-dashed border-[#cfd5da] bg-[#f7f7f9]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewSource}
                  alt="Compliance preview"
                  className="h-full w-full object-cover"
                />
              </div>
              <Field label="Image URL or public path" required>
                <div className="relative">
                  <ImageIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
                  <input
                    value={form.images}
                    onChange={(event) => onUpdate("images", event.target.value)}
                    className="filter-control pl-9"
                    placeholder="/images/home/example.jpg"
                    maxLength={4096}
                    required
                  />
                </div>
              </Field>
            </div>
            <Field label="Description" required>
              <textarea
                value={form.description}
                onChange={(event) =>
                  onUpdate("description", event.target.value)
                }
                className="filter-control min-h-[245px] resize-y py-3"
                placeholder="Write the compliance service description…"
                maxLength={10_000}
                required
              />
            </Field>
          </section>

          <section className="grid gap-4 border-t border-[#edf0f2] pt-6 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Title" required>
              <input
                autoFocus
                value={form.title}
                onChange={(event) => {
                  const title = event.target.value;
                  const previousGenerated = slugify(form.title);
                  onUpdate("title", title);
                  if (
                    !editing &&
                    (!form.slug || form.slug === previousGenerated)
                  ) {
                    onUpdate("slug", slugify(title));
                  }
                }}
                className="filter-control"
                maxLength={160}
                required
              />
            </Field>
            <Field label="Slug" required>
              <input
                value={form.slug}
                onChange={(event) =>
                  onUpdate("slug", slugify(event.target.value))
                }
                className="filter-control"
                maxLength={180}
                required
              />
            </Field>
            <Field label="Total price (USD)" required>
              <div className="relative">
                <BadgeDollarSign className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
                <input
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="0.01"
                  value={form.totalPrice}
                  onChange={(event) =>
                    onUpdate("totalPrice", event.target.value)
                  }
                  className="filter-control pl-9"
                  required
                />
              </div>
            </Field>
            <Field label="Icon class" required>
              <input
                value={form.icon}
                onChange={(event) => onUpdate("icon", event.target.value)}
                className="filter-control"
                placeholder="fas fa-upload"
                maxLength={120}
                required
              />
            </Field>
            <Field label="Icon color" required>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={`#${form.color}`}
                  onChange={(event) =>
                    onUpdate("color", event.target.value.slice(1))
                  }
                  className="h-11 w-14 rounded-xl border border-[#dfe4e8] bg-white p-1"
                  aria-label="Choose icon color"
                />
                <input
                  value={form.color}
                  onChange={(event) =>
                    onUpdate(
                      "color",
                      event.target.value.replace(/[^0-9a-f]/gi, "").slice(0, 6),
                    )
                  }
                  className="filter-control"
                  maxLength={6}
                  required
                />
              </div>
            </Field>
            <label className="flex min-h-11 items-center gap-3 rounded-xl border border-[#dfe4e8] px-4 py-3 text-sm font-semibold text-[#37414a]">
              <input
                type="checkbox"
                checked={form.status}
                onChange={(event) => onUpdate("status", event.target.checked)}
                className="size-4 accent-[#7b61ff]"
              />
              Active compliance
            </label>
          </section>

          <section className="border-t border-[#edf0f2] pt-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="section-eyebrow text-[#7b61ff]">
                  Price breakdown
                </p>
                <h3 className="mt-1 text-xl font-bold text-[#1d1f23]">
                  Details
                </h3>
                <p className="mt-1 text-sm text-[#66727d]">
                  Rows are saved and displayed in this order.
                </p>
              </div>
              <button
                type="button"
                onClick={onAddDetail}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#d9d2ff] bg-[#f5f2ff] px-4 py-2.5 text-sm font-bold text-[#6750e6]"
              >
                <Plus className="size-4" /> Add detail
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {form.details.map((detail, index) => (
                <article
                  key={detail.key}
                  className="rounded-2xl border border-[#dfe4e8] bg-[#fbfbfc] p-4 sm:p-5"
                >
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <p className="text-sm font-bold text-[#37414a]">
                      Detail {index + 1}
                    </p>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => onMoveDetail(index, index - 1)}
                        className="icon-action disabled:opacity-30"
                        aria-label={`Move detail ${index + 1} up`}
                      >
                        <ArrowUp className="size-4" />
                      </button>
                      <button
                        type="button"
                        disabled={index === form.details.length - 1}
                        onClick={() => onMoveDetail(index, index + 1)}
                        className="icon-action disabled:opacity-30"
                        aria-label={`Move detail ${index + 1} down`}
                      >
                        <ArrowDown className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveDetail(index)}
                        className="icon-action text-red-600"
                        aria-label={`Remove detail ${index + 1}`}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-[minmax(180px,1fr)_160px_auto]">
                    <Field label="Title" required>
                      <input
                        value={detail.title}
                        onChange={(event) =>
                          onUpdateDetail(index, "title", event.target.value)
                        }
                        className="filter-control"
                        maxLength={160}
                        required
                      />
                    </Field>
                    <Field label="Price (USD)">
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.01"
                        value={detail.price}
                        onChange={(event) =>
                          onUpdateDetail(index, "price", event.target.value)
                        }
                        className="filter-control"
                      />
                    </Field>
                    <label className="flex items-end gap-2 pb-3 text-sm font-semibold text-[#37414a]">
                      <input
                        type="checkbox"
                        checked={detail.status}
                        onChange={(event) =>
                          onUpdateDetail(index, "status", event.target.checked)
                        }
                        className="size-4 accent-[#7b61ff]"
                      />
                      Active
                    </label>
                  </div>
                  <Field label="Details">
                    <textarea
                      value={detail.details}
                      onChange={(event) =>
                        onUpdateDetail(index, "details", event.target.value)
                      }
                      className="filter-control mt-3 min-h-24 resize-y py-3"
                      placeholder="Describe what this detail includes…"
                      maxLength={20_000}
                    />
                  </Field>
                </article>
              ))}
              {!form.details.length ? (
                <div className="rounded-2xl border border-dashed border-[#cfd5da] px-5 py-8 text-center">
                  <p className="text-sm font-semibold text-[#5f6a74]">
                    No detail rows yet.
                  </p>
                  <p className="mt-1 text-xs text-[#8a949d]">
                    The source workflow allows an empty breakdown; add rows when
                    the service needs itemized pricing.
                  </p>
                </div>
              ) : null}
            </div>
          </section>
        </div>

        <div className="sticky bottom-0 z-20 flex flex-col-reverse gap-2 border-t border-[#edf0f2] bg-white px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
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
                ? "Update compliance"
                : "Create compliance"}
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
