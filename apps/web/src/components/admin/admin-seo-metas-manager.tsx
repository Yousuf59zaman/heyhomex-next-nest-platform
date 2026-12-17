"use client";

import {
  FileSearch,
  ImagePlus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type {
  AdminPermissions,
  AdminSeoMeta,
  AdminSeoMetaListResponse,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

type MetaForm = Omit<AdminSeoMeta, "id" | "created_at">;

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const emptyForm: MetaForm = {
  title: "",
  description: "",
  og_title: "",
  og_description: "",
  og_image: "",
  og_image_alt: "",
  og_url: "",
  og_type: "website",
  og_locale: "en_US",
  twitter_card: "summary_large_image",
  twitter_title: "",
  twitter_site: "@heyhomex",
  twitter_description: "",
  twitter_image: "",
  twitter_image_alt: "",
  twitter_creator: "@heyhomex",
  keywords: "",
  robots: "index, follow",
  author: "HeyHomex",
  publisher: "HeyHomex",
  canonical: "",
  slug: "",
  status: 1,
};

const isImageSource = (value: string) =>
  /^(?:\/\S+|https?:\/\/\S+|data:image\/(?:png|jpeg|jpg|webp|gif);base64,)/i.test(
    value,
  );

const isHttpUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  return Array.isArray(payload.message)
    ? payload.message.join(" ")
    : (payload.message ?? fallback);
};

export function AdminSeoMetasManager() {
  const [items, setItems] = useState<AdminSeoMeta[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] = useState<AdminSeoMeta | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminSeoMeta | null>(null);
  const [form, setForm] = useState<MetaForm>(emptyForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const response = await fetch("/api/backend/admin/metas/all", {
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
        | AdminSeoMetaListResponse
        | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "message" in payload && payload.message
            ? payload.message
            : "Metas could not be loaded.",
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
        error instanceof Error ? error.message : "Metas could not be loaded.",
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
    setForm({ ...emptyForm });
    clearFeedback();
    setDialogOpen(true);
  };

  const openEdit = (item: AdminSeoMeta) => {
    const { id: _id, created_at: _createdAt, ...values } = item;
    void _id;
    void _createdAt;
    setEditing(item);
    setForm(values);
    clearFeedback();
    setDialogOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const body = Object.fromEntries(
      Object.entries(form).map(([key, value]) => [
        key,
        typeof value === "string" ? value.trim() : value,
      ]),
    ) as MetaForm;
    const allTextPresent = Object.entries(body).every(
      ([key, value]) => key === "status" || String(value).length > 0,
    );
    if (
      !allTextPresent ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(body.slug) ||
      !/^[a-z]{2}_[A-Z]{2}$/.test(body.og_locale) ||
      !/^@[A-Za-z0-9_]{1,30}$/.test(body.twitter_site) ||
      !/^@[A-Za-z0-9_]{1,30}$/.test(body.twitter_creator) ||
      !isHttpUrl(body.og_url) ||
      !isHttpUrl(body.canonical) ||
      !isImageSource(body.og_image) ||
      !isImageSource(body.twitter_image)
    ) {
      setIsError(true);
      setMessage(
        "Complete every meta field with valid HTTP(S) URLs, images, locale (en_US), Twitter handles, and a kebab-case slug.",
      );
      return;
    }
    setSaving(true);
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/metas${editing ? `/${editing.id}` : ""}`,
        {
          method: editing ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!response.ok) {
        throw new Error(await readMessage(response, "Meta could not be saved."));
      }
      const wasEditing = Boolean(editing);
      setDialogOpen(false);
      setEditing(null);
      if (!wasEditing && page !== 1) setPage(1);
      else await load();
      setMessage(wasEditing ? "Meta updated." : "Meta created.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Meta could not be saved.",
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
        `/api/backend/admin/metas/${pendingDelete.id}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        throw new Error(await readMessage(response, "Meta could not be deleted."));
      }
      setPendingDelete(null);
      await load();
      setMessage("Meta moved to trash.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Meta could not be deleted.",
      );
    } finally {
      setSaving(false);
    }
  };

  const restore = async (item: AdminSeoMeta) => {
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/metas/restore/${item.id}`,
        { method: "POST" },
      );
      if (!response.ok) {
        throw new Error(await readMessage(response, "Meta could not be restored."));
      }
      await load();
      setMessage("Meta restored.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Meta could not be restored.",
      );
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Search and social discovery"
        title="Metas"
        description="Manage complete page metadata, Open Graph previews, Twitter cards, crawling directives, and canonical URLs."
        icon={FileSearch}
        action={
          permissions.add && !trashed ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white"
            >
              <Plus className="size-4" /> Create meta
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
            <span className="sr-only">Search metas</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="Search title, slug, description, keywords…"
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
            aria-label="Filter metas by status"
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
                <th>Preview</th>
                <th>Title and description</th>
                <th>Slug</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    {item.og_image ? (
                      <div
                        role="img"
                        aria-label={`${item.title} Open Graph preview`}
                        className="h-16 w-28 rounded-xl border border-[#edf0f2] bg-cover bg-center bg-no-repeat"
                        style={{
                          backgroundImage: `url(${JSON.stringify(item.og_image)})`,
                        }}
                      />
                    ) : (
                      <ImagePlus className="size-5 text-[#96a0a9]" />
                    )}
                  </td>
                  <td className="max-w-xl whitespace-normal">
                    <p className="font-bold">{item.title}</p>
                    <p className="mt-1 text-sm leading-6 text-[#5b6670]">
                      {item.description}
                    </p>
                  </td>
                  <td className="text-[#5b6670]">{item.slug}</td>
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
                  <td colSpan={5} className="py-12 text-center text-[#7b8793]">
                    No metas match the current filters.
                  </td>
                </tr>
              ) : null}
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#7b8793]">
                    Loading metas…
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
        <MetaDialog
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
          aria-labelledby="meta-delete-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">Confirm deletion</p>
            <h2 id="meta-delete-title" className="mt-1 text-2xl font-bold">
              Move this meta to trash?
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#66727d]">
              {pendingDelete.title} can be restored from the trash filter.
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

function MetaDialog({
  editing,
  form,
  setForm,
  saving,
  setError,
  onClose,
  onSubmit,
}: {
  editing: AdminSeoMeta | null;
  form: MetaForm;
  setForm: React.Dispatch<React.SetStateAction<MetaForm>>;
  saving: boolean;
  setError: (message: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent) => Promise<void>;
}) {
  const setField = (field: keyof MetaForm, value: string | number) =>
    setForm((current) => ({ ...current, [field]: value }));

  const readImage = (field: "og_image" | "twitter_image", file?: File) => {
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
      if (typeof reader.result === "string") setField(field, reader.result);
    };
    reader.onerror = () => setError("The image could not be read.");
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-[70] overflow-y-auto bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="meta-dialog-title"
    >
      <form
        onSubmit={(event) => void onSubmit(event)}
        className="mx-auto my-6 w-full max-w-5xl rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="section-eyebrow">Search and social discovery</p>
            <h2 id="meta-dialog-title" className="mt-1 text-2xl font-bold">
              {editing ? "Edit Meta" : "Create Meta"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="icon-action"
            aria-label="Close meta dialog"
          >
            <X className="size-5" />
          </button>
        </div>

        <MetaSection title="Page metadata" description="Core search result and indexing information.">
          <MetaInput autoFocus label="Title" value={form.title} onChange={(value) => setField("title", value)} placeholder="Enter page title" />
          <MetaInput label="Slug" value={form.slug} onChange={(value) => setField("slug", value.toLowerCase())} placeholder="page-url-slug" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" />
          <MetaTextarea label="Description" value={form.description} onChange={(value) => setField("description", value)} placeholder="Enter page description" />
          <MetaInput label="Keywords" value={form.keywords} onChange={(value) => setField("keywords", value)} placeholder="keyword1, keyword2" />
          <MetaInput label="Robots" value={form.robots} onChange={(value) => setField("robots", value)} placeholder="index, follow" />
          <MetaInput label="Author" value={form.author} onChange={(value) => setField("author", value)} placeholder="Author name" />
          <MetaInput label="Publisher" value={form.publisher} onChange={(value) => setField("publisher", value)} placeholder="Publisher organization" />
          <MetaInput label="Canonical" type="url" value={form.canonical} onChange={(value) => setField("canonical", value)} placeholder="https://example.com/canonical-url" />
        </MetaSection>

        <MetaSection title="Open Graph" description="Facebook, LinkedIn, messaging, and rich link previews.">
          <MetaInput label="OG Title" value={form.og_title} onChange={(value) => setField("og_title", value)} placeholder="Enter Open Graph title" />
          <MetaTextarea label="OG Description" value={form.og_description} onChange={(value) => setField("og_description", value)} placeholder="Enter Open Graph description" />
          <MetaInput label="OG URL" type="url" value={form.og_url} onChange={(value) => setField("og_url", value)} placeholder="https://example.com/page" />
          <MetaInput label="OG Type" value={form.og_type} onChange={(value) => setField("og_type", value)} placeholder="website" />
          <MetaInput label="OG Locale" value={form.og_locale} onChange={(value) => setField("og_locale", value)} placeholder="en_US" pattern="[a-z]{2}_[A-Z]{2}" />
          <MetaInput label="OG Image Alt" value={form.og_image_alt} onChange={(value) => setField("og_image_alt", value)} placeholder="Accessible image description" />
          <div className="md:col-span-2">
            <MetaImageField label="OG Image" uploadLabel="Upload OG image" value={form.og_image} onChange={(value) => setField("og_image", value)} onFile={(file) => readImage("og_image", file)} />
          </div>
        </MetaSection>

        <MetaSection title="Twitter card" description="Twitter/X card content and attribution.">
          <MetaInput label="Twitter Card" value={form.twitter_card} onChange={(value) => setField("twitter_card", value)} placeholder="summary_large_image" />
          <MetaInput label="Twitter Title" value={form.twitter_title} onChange={(value) => setField("twitter_title", value)} placeholder="Enter Twitter card title" />
          <MetaTextarea label="Twitter Description" value={form.twitter_description} onChange={(value) => setField("twitter_description", value)} placeholder="Enter Twitter card description" />
          <MetaInput label="Twitter Site" value={form.twitter_site} onChange={(value) => setField("twitter_site", value)} placeholder="@yoursite" pattern="@[A-Za-z0-9_]{1,30}" />
          <MetaInput label="Twitter Creator" value={form.twitter_creator} onChange={(value) => setField("twitter_creator", value)} placeholder="@creator" pattern="@[A-Za-z0-9_]{1,30}" />
          <MetaInput label="Twitter Image Alt" value={form.twitter_image_alt} onChange={(value) => setField("twitter_image_alt", value)} placeholder="Accessible image description" />
          <div className="md:col-span-2">
            <MetaImageField label="Twitter Image" uploadLabel="Upload Twitter image" value={form.twitter_image} onChange={(value) => setField("twitter_image", value)} onFile={(file) => readImage("twitter_image", file)} />
          </div>
        </MetaSection>

        <label className="mt-5 flex items-center gap-3 rounded-xl border border-[#dfe4e8] p-4">
          <input
            type="checkbox"
            checked={form.status === 1}
            onChange={(event) => setField("status", event.target.checked ? 1 : 0)}
            className="size-4"
          />
          <span>
            <b className="block text-sm">Active</b>
            <span className="text-xs text-[#7b8793]">Publish this metadata record.</span>
          </span>
        </label>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="pagination-link">Cancel</button>
          <button type="submit" disabled={saving} className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">
            {saving ? "Saving…" : editing ? "Update meta" : "Create meta"}
          </button>
        </div>
      </form>
    </div>
  );
}

function MetaSection({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 rounded-2xl border border-[#dfe4e8] bg-[#fbfcfd] p-4">
      <h3 className="text-base font-bold">{title}</h3>
      <p className="mt-1 text-xs text-[#7b8793]">{description}</p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}

function MetaInput({ label, value, onChange, placeholder, type = "text", pattern, autoFocus = false }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; type?: string; pattern?: string; autoFocus?: boolean }) {
  return (
    <label className="block text-sm font-semibold">
      {label}<span className="text-red-500"> *</span>
      <input autoFocus={autoFocus} type={type} value={value} onChange={(event) => onChange(event.target.value)} className="filter-control mt-2" placeholder={placeholder} pattern={pattern} required />
    </label>
  );
}

function MetaTextarea({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label className="block text-sm font-semibold">
      {label}<span className="text-red-500"> *</span>
      <textarea value={value} onChange={(event) => onChange(event.target.value)} className="filter-control mt-2 min-h-28 resize-y py-3" placeholder={placeholder} required />
    </label>
  );
}

function MetaImageField({ label, uploadLabel, value, onChange, onFile }: { label: string; uploadLabel: string; value: string; onChange: (value: string) => void; onFile: (file?: File) => void }) {
  return (
    <div className="grid gap-3 md:grid-cols-[1fr_180px] md:items-end">
      <label className="block text-sm font-semibold">
        {label}<span className="text-red-500"> *</span>
        <input value={value} onChange={(event) => onChange(event.target.value)} className="filter-control mt-2" placeholder="/images/preview.png or https://…" required />
      </label>
      <label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#bcc7d0] bg-white px-3 text-sm font-semibold text-[#596673]">
        <Upload className="size-4" /> {uploadLabel}
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={(event) => onFile(event.target.files?.[0])} />
      </label>
      {value && isImageSource(value) ? (
        <div role="img" aria-label={`${label} preview`} className="h-36 rounded-2xl border border-[#edf0f2] bg-contain bg-center bg-no-repeat md:col-span-2" style={{ backgroundImage: `url(${JSON.stringify(value)})` }} />
      ) : null}
    </div>
  );
}
