"use client";

import {
  Building2,
  ImagePlus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  UsersRound,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type {
  AdminBrandAssetItem,
  AdminBrandAssetListResponse,
  AdminPermissions,
  AdminTrustedBrand,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

type BrandAssetResource = "trusted-brands" | "partners";

const configs = {
  "trusted-brands": {
    title: "Trusted brands",
    singular: "Trusted brand",
    eyebrow: "Brand credibility",
    description:
      "Manage the trusted-brand artwork, title, slug, and publishing status used across HeyHomex content.",
  },
  partners: {
    title: "Partners",
    singular: "Partner",
    eyebrow: "Partner network",
    description:
      "Manage partner names, logos, descriptions, and visibility for public HeyHomex surfaces.",
  },
} as const;

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const emptyForm = {
  title: "",
  name: "",
  slug: "",
  short_desc: "",
  media: "",
  status: 0 as 0 | 1,
};

const isTrustedBrand = (
  item: AdminBrandAssetItem,
): item is AdminTrustedBrand => "title" in item;

const itemTitle = (item: AdminBrandAssetItem) =>
  isTrustedBrand(item) ? item.title : item.name;

const itemMedia = (item: AdminBrandAssetItem) =>
  isTrustedBrand(item) ? item.photo : item.logo;

const isImageSource = (value: string) =>
  /^(?:\/\S+|https?:\/\/\S+|data:image\/(?:png|jpeg|jpg|webp|gif);base64,)/i.test(
    value,
  );

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  return Array.isArray(payload.message)
    ? payload.message.join(" ")
    : (payload.message ?? fallback);
};

export function AdminBrandAssetManager({
  resource,
}: {
  resource: BrandAssetResource;
}) {
  const config = configs[resource];
  const [items, setItems] = useState<AdminBrandAssetItem[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] = useState<AdminBrandAssetItem | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<AdminBrandAssetItem | null>(null);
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
        | AdminBrandAssetListResponse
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

  const openEdit = (item: AdminBrandAssetItem) => {
    setEditing(item);
    setForm(
      isTrustedBrand(item)
        ? {
            ...emptyForm,
            title: item.title,
            slug: item.slug,
            media: item.photo,
            status: item.status,
          }
        : {
            ...emptyForm,
            name: item.name,
            short_desc: item.short_desc,
            media: item.logo,
            status: item.status,
          },
    );
    clearFeedback();
    setDialogOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const trustedBrandBody = {
      title: form.title.trim(),
      slug: form.slug.trim().toLowerCase(),
      photo: form.media.trim(),
      status: form.status,
    };
    const partnerBody = {
      name: form.name.trim(),
      short_desc: form.short_desc.trim(),
      logo: form.media.trim(),
      status: form.status,
    };
    const isValid =
      resource === "trusted-brands"
        ? Boolean(
            trustedBrandBody.title &&
              /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(trustedBrandBody.slug) &&
              isImageSource(trustedBrandBody.photo),
          )
        : Boolean(
            partnerBody.name &&
              partnerBody.short_desc &&
              isImageSource(partnerBody.logo),
          );
    if (!isValid) {
      setIsError(true);
      setMessage(
        resource === "trusted-brands"
          ? "Title, kebab-case slug, and a valid local, HTTP(S), or uploaded image are required."
          : "Name, short description, and a valid local, HTTP(S), or uploaded logo are required.",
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
          body: JSON.stringify(
            resource === "trusted-brands" ? trustedBrandBody : partnerBody,
          ),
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

  const restore = async (item: AdminBrandAssetItem) => {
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
        icon={resource === "trusted-brands" ? Building2 : UsersRound}
        action={
          permissions.add && !trashed ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white"
            >
              <Plus className="size-4" /> Create {config.singular.toLowerCase()}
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
          <table className="data-table min-w-[860px]">
            <thead>
              <tr>
                <th>Artwork</th>
                <th>{resource === "trusted-brands" ? "Title" : "Name"}</th>
                <th>
                  {resource === "trusted-brands" ? "Slug" : "Short description"}
                </th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div
                      role="img"
                      aria-label={`${itemTitle(item)} artwork`}
                      className="h-14 w-24 rounded-xl border border-[#edf0f2] bg-contain bg-center bg-no-repeat"
                      style={{ backgroundImage: `url(${JSON.stringify(itemMedia(item))})` }}
                    />
                  </td>
                  <td className="font-bold">{itemTitle(item)}</td>
                  <td className="max-w-lg whitespace-normal text-[#5b6670]">
                    {isTrustedBrand(item) ? item.slug : item.short_desc}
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
                          aria-label={`Restore ${itemTitle(item)}`}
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
                              aria-label={`Edit ${itemTitle(item)}`}
                            >
                              <Pencil className="size-4" />
                            </button>
                          ) : null}
                          {permissions.delete ? (
                            <button
                              type="button"
                              onClick={() => setPendingDelete(item)}
                              className="icon-action text-red-600"
                              aria-label={`Move ${itemTitle(item)} to trash`}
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
        <BrandAssetDialog
          resource={resource}
          editing={editing}
          form={form}
          setForm={setForm}
          saving={saving}
          setError={(value) => {
            setIsError(true);
            setMessage(value);
          }}
          onClose={() => setDialogOpen(false)}
          onSubmit={save}
        />
      ) : null}

      {pendingDelete ? (
        <div
          className="fixed inset-0 z-[75] grid place-items-center bg-black/45 p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="brand-asset-delete-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">Confirm deletion</p>
            <h2 id="brand-asset-delete-title" className="mt-1 text-2xl font-bold">
              Move {itemTitle(pendingDelete)} to trash?
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#66727d]">
              The record can be restored from the trash filter.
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

function BrandAssetDialog({
  resource,
  editing,
  form,
  setForm,
  saving,
  setError,
  onClose,
  onSubmit,
}: {
  resource: BrandAssetResource;
  editing: AdminBrandAssetItem | null;
  form: typeof emptyForm;
  setForm: React.Dispatch<React.SetStateAction<typeof emptyForm>>;
  saving: boolean;
  setError: (message: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent) => Promise<void>;
}) {
  const title = resource === "trusted-brands" ? "trusted brand" : "partner";
  const setField = (field: keyof typeof emptyForm, value: string) =>
    setForm((current) => ({ ...current, [field]: value }));

  const readImage = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choose a PNG, JPEG, WebP, or GIF image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Image must be 2 MB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setField("media", reader.result);
    };
    reader.onerror = () => setError("The image could not be read.");
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="brand-asset-dialog-title"
    >
      <form
        onSubmit={(event) => void onSubmit(event)}
        className="my-auto w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="section-eyebrow">Brand content</p>
            <h2 id="brand-asset-dialog-title" className="mt-1 text-2xl font-bold">
              {editing ? `Edit ${title}` : `Create ${title}`}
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
          {resource === "trusted-brands" ? (
            <>
              <Field
                label="Title"
                value={form.title}
                onChange={(value) => setField("title", value)}
                placeholder="Trusted brand title"
              />
              <Field
                label="Slug"
                value={form.slug}
                onChange={(value) => setField("slug", value)}
                placeholder="trusted-brand-title"
              />
            </>
          ) : (
            <>
              <div className="sm:col-span-2">
                <Field
                  label="Name"
                  value={form.name}
                  onChange={(value) => setField("name", value)}
                  placeholder="Partner name"
                />
              </div>
              <label className="block text-sm font-semibold sm:col-span-2">
                Short description
                <textarea
                  value={form.short_desc}
                  onChange={(event) => setField("short_desc", event.target.value)}
                  className="filter-control mt-2 min-h-28 resize-y py-3"
                  maxLength={1200}
                  required
                />
              </label>
            </>
          )}

          <div className="space-y-4 sm:col-span-2">
            <label className="block text-sm font-semibold">
              {resource === "trusted-brands" ? "Photo" : "Logo"} source
              <input
                value={form.media}
                onChange={(event) => setField("media", event.target.value)}
                className="filter-control mt-2"
                placeholder="/images/brand.png or https://…"
                required
              />
            </label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#bcc7d0] bg-[#f8fafb] px-4 py-4 text-sm font-semibold text-[#596673]">
              <Upload className="size-4" /> Upload image (max 2 MB)
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(event) => readImage(event.target.files?.[0])}
                className="sr-only"
              />
            </label>
          </div>

          <div className="rounded-xl border border-[#dfe4e8] p-4 sm:col-span-2">
            {isImageSource(form.media) ? (
              <div
                role="img"
                aria-label="Artwork preview"
                className="h-40 rounded-xl bg-slate-50 bg-contain bg-center bg-no-repeat"
                style={{ backgroundImage: `url(${JSON.stringify(form.media)})` }}
              />
            ) : (
              <div className="grid h-40 place-items-center rounded-xl bg-slate-50 text-[#7b8793]">
                <span className="flex items-center gap-2 text-sm">
                  <ImagePlus className="size-5" /> Image preview
                </span>
              </div>
            )}
          </div>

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
            {saving ? "Saving…" : editing ? "Save changes" : `Create ${title}`}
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
