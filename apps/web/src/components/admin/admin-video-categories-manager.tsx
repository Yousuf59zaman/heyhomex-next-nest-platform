"use client";

import {
  ImagePlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type {
  AdminPermissions,
  AdminVideoCategory,
  AdminVideoCategoryListResponse,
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
  description: "",
  media: "",
  is_active: 1 as 0 | 1,
};

const slugify = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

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

export function AdminVideoCategoriesManager() {
  const [items, setItems] = useState<AdminVideoCategory[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<AdminVideoCategory | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<AdminVideoCategory | null>(null);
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
      const query = new URLSearchParams({
        page: String(page),
        length: "10",
      });
      if (search) query.set("name", search);
      const response = await fetch(
        `/api/backend/categories/drop-down?${query.toString()}`,
        { cache: "no-store" },
      );
      const payload = (await response.json()) as
        | AdminVideoCategoryListResponse
        | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "message" in payload && payload.message
            ? payload.message
            : "Video categories could not be loaded.",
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
          : "Video categories could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, search]);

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

  const openEdit = (item: AdminVideoCategory) => {
    setEditing(item);
    setForm({
      name: item.name,
      slug: item.slug,
      description: item.description ?? "",
      media: item.category_image ?? "",
      is_active: item.is_active,
    });
    clearFeedback();
    setDialogOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const body = {
      name: form.name.trim(),
      slug: form.slug.trim().toLowerCase(),
      description: form.description.trim(),
      ...(form.media.trim() ? { category_image: form.media.trim() } : {}),
      is_active: form.is_active,
    };
    if (
      !body.name ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(body.slug) ||
      (form.media.trim() && !isImageSource(form.media.trim()))
    ) {
      setIsError(true);
      setMessage(
        "Name and kebab-case slug are required. Image must be a valid local, HTTP(S), or uploaded image when provided.",
      );
      return;
    }
    setSaving(true);
    clearFeedback();
    try {
      const response = await fetch(
        editing
          ? `/api/backend/categories/${editing.id}/update`
          : "/api/backend/categories/store",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Video category could not be saved."),
        );
      }
      const wasEditing = Boolean(editing);
      setDialogOpen(false);
      setEditing(null);
      if (!wasEditing && page !== 1) setPage(1);
      else await load();
      setMessage(
        wasEditing ? "Video category updated." : "Video category created.",
      );
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Video category could not be saved.",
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
        `/api/backend/categories/${pendingDelete.id}/delete`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Video category could not be deleted."),
        );
      }
      setPendingDelete(null);
      await load();
      setMessage("Video category deleted.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Video category could not be deleted.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Video library"
        title="Video Categories"
        description="Organize video content with searchable names, stable slugs, descriptive artwork, and publishing controls."
        icon={Video}
        action={
          permissions.add ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white"
            >
              <Plus className="size-4" /> Create video category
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
          className="grid gap-3 sm:grid-cols-[minmax(220px,1fr)_auto]"
        >
          <label className="relative">
            <span className="sr-only">Search video categories</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="Search name, slug, or description…"
            />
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
          <table className="data-table min-w-[920px]">
            <thead>
              <tr>
                <th>#</th>
                <th>Image</th>
                <th>Name</th>
                <th>Description</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={item.id}>
                  <td className="text-[#7b8793]">
                    {(page - 1) * 10 + index + 1}
                  </td>
                  <td>
                    {item.category_image ? (
                      <div
                        role="img"
                        aria-label={`${item.name} category artwork`}
                        className="h-14 w-24 rounded-xl border border-[#edf0f2] bg-cover bg-center bg-no-repeat"
                        style={{
                          backgroundImage: `url(${JSON.stringify(item.category_image)})`,
                        }}
                      />
                    ) : (
                      <div className="grid h-14 w-24 place-items-center rounded-xl border border-dashed border-[#d6dde2] bg-[#f8fafb] text-[#96a0a9]">
                        <ImagePlus className="size-5" />
                      </div>
                    )}
                  </td>
                  <td>
                    <p className="font-bold">{item.name}</p>
                    <p className="mt-1 text-xs text-[#7b8793]">{item.slug}</p>
                  </td>
                  <td className="max-w-lg whitespace-normal text-[#5b6670]">
                    {item.description || "—"}
                  </td>
                  <td>
                    <span
                      className={`status-badge ${item.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}
                    >
                      {item.is_active ? "Active" : "Inactive"}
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
                  <td colSpan={6} className="py-12 text-center text-[#7b8793]">
                    No video categories match the current search.
                  </td>
                </tr>
              ) : null}
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#7b8793]">
                    Loading video categories…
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
        <VideoCategoryDialog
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
          aria-labelledby="video-category-delete-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">Confirm deletion</p>
            <h2
              id="video-category-delete-title"
              className="mt-1 text-2xl font-bold"
            >
              Delete this video category?
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#66727d]">
              {pendingDelete.name} will no longer appear in the category list.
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
                {saving ? "Deleting…" : "Delete category"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function VideoCategoryDialog({
  editing,
  form,
  setForm,
  saving,
  setError,
  onClose,
  onSubmit,
}: {
  editing: AdminVideoCategory | null;
  form: typeof emptyForm;
  setForm: React.Dispatch<React.SetStateAction<typeof emptyForm>>;
  saving: boolean;
  setError: (message: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent) => Promise<void>;
}) {
  const setField = (field: keyof typeof emptyForm, value: string | number) =>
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
      aria-labelledby="video-category-dialog-title"
    >
      <form
        onSubmit={(event) => void onSubmit(event)}
        className="my-auto w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="section-eyebrow">Video library</p>
            <h2
              id="video-category-dialog-title"
              className="mt-1 text-2xl font-bold"
            >
              {editing ? "Edit video category" : "Create video category"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="icon-action"
            aria-label="Close video-category dialog"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            Name
            <input
              autoFocus
              value={form.name}
              onChange={(event) => {
                const value = event.target.value;
                setForm((current) => ({
                  ...current,
                  name: value,
                  ...(!editing ? { slug: slugify(value) } : {}),
                }));
              }}
              className="filter-control mt-2"
              placeholder="Market updates"
              maxLength={160}
              required
            />
          </label>
          <label className="block text-sm font-semibold">
            Slug
            <input
              value={form.slug}
              onChange={(event) => setField("slug", event.target.value)}
              className="filter-control mt-2"
              placeholder="market-updates"
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              maxLength={180}
              required
            />
          </label>
          <label className="block text-sm font-semibold sm:col-span-2">
            Description
            <textarea
              value={form.description}
              onChange={(event) => setField("description", event.target.value)}
              className="filter-control mt-2 min-h-28 resize-y py-3"
              placeholder="Describe the videos grouped in this category."
              maxLength={1500}
            />
          </label>

          <div className="space-y-4 sm:col-span-2">
            <label className="block text-sm font-semibold">
              Category image source (optional)
              <input
                value={form.media}
                onChange={(event) => setField("media", event.target.value)}
                className="filter-control mt-2"
                placeholder="/images/category.png or https://…"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#bcc7d0] bg-[#f8fafb] px-4 py-4 text-sm font-semibold text-[#596673]">
              <Upload className="size-4" /> Upload image (max 2 MB)
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="sr-only"
                onChange={(event) => readImage(event.target.files?.[0])}
              />
            </label>
            {form.media && isImageSource(form.media) ? (
              <div
                role="img"
                aria-label="Category image preview"
                className="h-36 rounded-2xl border border-[#edf0f2] bg-contain bg-center bg-no-repeat"
                style={{ backgroundImage: `url(${JSON.stringify(form.media)})` }}
              />
            ) : null}
          </div>
        </div>

        <label className="mt-4 flex items-center gap-3 rounded-xl border border-[#dfe4e8] p-4">
          <input
            type="checkbox"
            checked={form.is_active === 1}
            onChange={(event) =>
              setField("is_active", event.target.checked ? 1 : 0)
            }
            className="size-4"
          />
          <span>
            <b className="block text-sm">Active</b>
            <span className="text-xs text-[#7b8793]">
              Make this category available to video publishing workflows.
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
            {saving ? "Saving…" : "Save category"}
          </button>
        </div>
      </form>
    </div>
  );
}
