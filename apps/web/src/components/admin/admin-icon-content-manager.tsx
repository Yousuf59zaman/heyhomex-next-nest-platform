"use client";

import {
  Bolt,
  BriefcaseBusiness,
  Camera,
  Link2,
  MessageCircle,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UserCheck,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type {
  AdminFeature,
  AdminIconContentItem,
  AdminIconContentListResponse,
  AdminPermissions,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

export type IconContentResource = "features" | "social-links";

const configs = {
  features: {
    title: "Features",
    singular: "Feature",
    eyebrow: "Marketing content",
    description:
      "Manage the product benefits, descriptions, icons, colors, and visibility used by HeyHomex marketing surfaces.",
  },
  "social-links": {
    title: "Social links",
    singular: "Social link",
    eyebrow: "Brand presence",
    description:
      "Manage social destinations, display mode, ordering, icon style, color, size, and visibility.",
  },
} as const;

const iconChoices: Array<{
  value: string;
  label: string;
}> = [
  { value: "fas fa-upload", label: "Upload" },
  { value: "fas fa-magnifying-glass", label: "Search" },
  { value: "fas fa-user-check", label: "Verified user" },
  { value: "fas fa-star", label: "Star" },
  { value: "fas fa-bolt", label: "Bolt" },
  { value: "fab fa-facebook", label: "Facebook" },
  { value: "fab fa-instagram", label: "Instagram" },
  { value: "fab fa-linkedin", label: "LinkedIn" },
  { value: "fab fa-linkedin-in", label: "LinkedIn compact" },
  { value: "fab fa-twitter", label: "Twitter / X" },
  { value: "fab fa-youtube", label: "YouTube" },
];

function IconGlyph({ value, className }: { value: string; className: string }) {
  switch (value) {
    case "fas fa-upload":
      return <Upload className={className} />;
    case "fas fa-magnifying-glass":
      return <Search className={className} />;
    case "fas fa-user-check":
      return <UserCheck className={className} />;
    case "fas fa-star":
      return <Star className={className} />;
    case "fas fa-bolt":
      return <Bolt className={className} />;
    case "fab fa-facebook":
      return <Share2 className={className} />;
    case "fab fa-instagram":
      return <Camera className={className} />;
    case "fab fa-linkedin":
      return <BriefcaseBusiness className={className} />;
    case "fab fa-linkedin-in":
      return <Link2 className={className} />;
    case "fab fa-twitter":
      return <MessageCircle className={className} />;
    case "fab fa-youtube":
      return <Play className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const emptyForm = {
  name: "",
  description: "",
  social_title: "",
  url: "",
  hierarchy: "",
  icon: "fas fa-upload",
  display: "3",
  color: "0077ff",
  size: "20px",
  status: 0 as 0 | 1,
};

const isFeature = (item: AdminIconContentItem): item is AdminFeature =>
  "description" in item;

const itemTitle = (item: AdminIconContentItem) =>
  isFeature(item) ? item.name : item.social_title;

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  return Array.isArray(payload.message)
    ? payload.message.join(" ")
    : (payload.message ?? fallback);
};

export function AdminIconContentManager({
  resource,
}: {
  resource: IconContentResource;
}) {
  const config = configs[resource];
  const [items, setItems] = useState<AdminIconContentItem[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] = useState<AdminIconContentItem | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<AdminIconContentItem | null>(null);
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
        | AdminIconContentListResponse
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

  const openEdit = (item: AdminIconContentItem) => {
    setEditing(item);
    setForm(
      isFeature(item)
        ? {
            ...emptyForm,
            name: item.name,
            description: item.description,
            icon: item.icon,
            color: item.color,
            status: item.status,
          }
        : {
            ...emptyForm,
            social_title: item.social_title,
            url: item.url,
            hierarchy: String(item.hierarchy),
            icon: item.icon,
            display: String(item.display),
            color: item.color,
            size: item.size,
            status: item.status,
          },
    );
    clearFeedback();
    setDialogOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const featureBody = {
      name: form.name.trim(),
      description: form.description.trim(),
      icon: form.icon,
      color: form.color.replace("#", "").toLowerCase(),
      status: form.status,
    };
    const socialBody = {
      social_title: form.social_title.trim(),
      url: form.url.trim(),
      hierarchy: Number(form.hierarchy),
      icon: form.icon,
      display: Number(form.display),
      color: form.color.replace("#", "").toLowerCase(),
      size: form.size.trim().toLowerCase(),
      status: form.status,
    };
    const validFeature =
      featureBody.name &&
      featureBody.description &&
      featureBody.icon &&
      /^[0-9a-f]{3}(?:[0-9a-f]{3})?$/.test(featureBody.color);
    const validSocial =
      socialBody.social_title &&
      /^https?:\/\//i.test(socialBody.url) &&
      Number.isInteger(socialBody.hierarchy) &&
      socialBody.hierarchy >= 0 &&
      [1, 2, 3].includes(socialBody.display) &&
      /^\d{1,3}(?:px|rem|em)$/.test(socialBody.size) &&
      /^[0-9a-f]{3}(?:[0-9a-f]{3})?$/.test(socialBody.color);
    if (resource === "features" ? !validFeature : !validSocial) {
      setIsError(true);
      setMessage(
        resource === "features"
          ? "Name, description, icon, and valid hex color are required."
          : "Title, HTTP(S) URL, non-negative hierarchy, display, icon, CSS size, and hex color are required.",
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
            resource === "features" ? featureBody : socialBody,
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

  const restore = async (item: AdminIconContentItem) => {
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
        icon={resource === "features" ? Sparkles : Share2}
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
          <button type="submit" className="rounded-xl bg-[#1d1f23] px-5 text-sm font-semibold text-white">
            Search
          </button>
        </form>
        {message ? (
          <p className={`mt-3 text-sm ${isError ? "text-red-600" : "text-[#5b6670]"}`} role={isError ? "alert" : "status"}>
            {message}
          </p>
        ) : null}
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[820px]">
            <thead><tr><th>{resource === "features" ? "Name" : "Title"}</th><th>{resource === "features" ? "Description" : "Destination"}</th><th>Icon</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {items.map((item) => {
                return (
                  <tr key={item.id}>
                    <td className="font-bold">{itemTitle(item)}</td>
                    <td className="max-w-md whitespace-normal text-[#5b6670]">{isFeature(item) ? item.description : item.url}</td>
                    <td><span className="inline-flex size-10 items-center justify-center rounded-xl bg-slate-50" style={{ color: `#${item.color}` }} title={item.icon}><IconGlyph value={item.icon} className="size-5" /></span></td>
                    <td><span className={`status-badge ${item.status ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{item.status ? "Active" : "Inactive"}</span></td>
                    <td><div className="flex justify-end gap-2">
                      {trashed ? <button type="button" onClick={() => void restore(item)} className="icon-action" aria-label={`Restore ${itemTitle(item)}`}><RotateCcw className="size-4" /></button> : <>
                        {permissions.edit ? <button type="button" onClick={() => openEdit(item)} className="icon-action" aria-label={`Edit ${itemTitle(item)}`}><Pencil className="size-4" /></button> : null}
                        {permissions.delete ? <button type="button" onClick={() => setPendingDelete(item)} className="icon-action text-red-600" aria-label={`Move ${itemTitle(item)} to trash`}><Trash2 className="size-4" /></button> : null}
                      </>}
                    </div></td>
                  </tr>
                );
              })}
              {!loading && !items.length ? <tr><td colSpan={5} className="py-12 text-center text-[#7b8793]">No {config.title.toLowerCase()} found.</td></tr> : null}
              {loading ? <tr><td colSpan={5} className="py-12 text-center text-[#7b8793]">Loading {config.title.toLowerCase()}…</td></tr> : null}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-[#edf0f2] px-4 py-4 text-sm text-[#66727d] sm:flex-row sm:items-center sm:justify-between">
          <span>{total} {config.title.toLowerCase()}</span>
          <div className="flex items-center gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="pagination-link disabled:opacity-40">Previous</button><span>Page {page} of {Math.max(lastPage, 1)}</span><button type="button" disabled={page >= lastPage} onClick={() => setPage((value) => value + 1)} className="pagination-link disabled:opacity-40">Next</button></div>
        </div>
      </section>

      {dialogOpen ? <IconContentDialog resource={resource} editing={editing} form={form} setForm={setForm} saving={saving} onClose={() => setDialogOpen(false)} onSubmit={save} /> : null}
      {pendingDelete ? <div className="fixed inset-0 z-[75] grid place-items-center bg-black/45 p-4" role="alertdialog" aria-modal="true" aria-labelledby="icon-content-delete-title"><div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><p className="section-eyebrow text-red-600">Confirm deletion</p><h2 id="icon-content-delete-title" className="mt-1 text-2xl font-bold">Move {itemTitle(pendingDelete)} to trash?</h2><p className="mt-3 text-sm leading-6 text-[#66727d]">The record can be restored from the trash filter.</p><div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setPendingDelete(null)} className="pagination-link">Cancel</button><button type="button" disabled={saving} onClick={() => void remove()} className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{saving ? "Deleting…" : "Move to trash"}</button></div></div></div> : null}
    </div>
  );
}

function IconContentDialog({
  resource,
  editing,
  form,
  setForm,
  saving,
  onClose,
  onSubmit,
}: {
  resource: IconContentResource;
  editing: AdminIconContentItem | null;
  form: typeof emptyForm;
  setForm: React.Dispatch<React.SetStateAction<typeof emptyForm>>;
  saving: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent) => Promise<void>;
}) {
  const setField = (field: keyof typeof emptyForm, value: string | number) =>
    setForm((current) => ({ ...current, [field]: value }));
  const title = resource === "features" ? "feature" : "social link";
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/45 p-4" role="dialog" aria-modal="true" aria-labelledby="icon-content-dialog-title">
      <form onSubmit={(event) => void onSubmit(event)} className="my-auto w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between"><div><p className="section-eyebrow">Icon content</p><h2 id="icon-content-dialog-title" className="mt-1 text-2xl font-bold">{editing ? `Edit ${title}` : `Create ${title}`}</h2></div><button type="button" onClick={onClose} className="icon-action" aria-label="Close dialog"><X className="size-5" /></button></div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {resource === "features" ? <>
            <Field label="Name" value={form.name} onChange={(value) => setField("name", value)} placeholder="Feature name" />
            <label className="block text-sm font-semibold sm:col-span-2">Description<textarea value={form.description} onChange={(event) => setField("description", event.target.value)} className="filter-control mt-2 min-h-28 resize-y py-3" maxLength={1000} required /></label>
          </> : <>
            <Field label="Title" value={form.social_title} onChange={(value) => setField("social_title", value)} placeholder="Social platform" />
            <Field label="URL" value={form.url} onChange={(value) => setField("url", value)} placeholder="https://example.com" type="url" />
            <Field label="Hierarchy" value={form.hierarchy} onChange={(value) => setField("hierarchy", value)} placeholder="1" type="number" />
            <label className="block text-sm font-semibold">Display<select value={form.display} onChange={(event) => setField("display", event.target.value)} className="filter-control mt-2"><option value="1">Icon</option><option value="2">Text</option><option value="3">Icon &amp; Text</option></select></label>
            <Field label="Icon size" value={form.size} onChange={(value) => setField("size", value)} placeholder="20px" />
          </>}
          <label className="block text-sm font-semibold">Icon<select value={form.icon} onChange={(event) => setField("icon", event.target.value)} className="filter-control mt-2">{iconChoices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}</select></label>
          <label className="block text-sm font-semibold">Icon color<div className="mt-2 flex items-center gap-3"><input type="color" value={`#${form.color.replace("#", "")}`} onChange={(event) => setField("color", event.target.value.replace("#", ""))} className="h-11 w-16 rounded-lg border border-[#dfe4e8] bg-white p-1" /><input value={form.color} onChange={(event) => setField("color", event.target.value.replace("#", ""))} className="filter-control" maxLength={6} aria-label="Hex color" /></div></label>
          <div className="flex items-center gap-3 rounded-xl border border-[#dfe4e8] p-4"><span className="inline-flex size-12 items-center justify-center rounded-xl bg-slate-50" style={{ color: `#${form.color.replace("#", "")}` }}><IconGlyph value={form.icon} className="size-6" /></span><div><p className="text-sm font-bold">Icon preview</p><p className="text-xs text-[#66727d]">{form.icon}</p></div></div>
          <label className="flex items-center gap-3 rounded-xl border border-[#dfe4e8] p-4 text-sm font-semibold"><input type="checkbox" checked={form.status === 1} onChange={(event) => setForm((current) => ({ ...current, status: event.target.checked ? 1 : 0 }))} className="size-4 accent-[#7b61ff]" />Active</label>
        </div>
        <div className="mt-6 flex justify-end gap-2"><button type="button" onClick={onClose} className="pagination-link">Cancel</button><button type="submit" disabled={saving} className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving…" : editing ? "Save changes" : `Create ${title}`}</button></div>
      </form>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, type = "text" }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; type?: "text" | "url" | "number" }) {
  return <label className="block text-sm font-semibold">{label}<input value={value} onChange={(event) => onChange(event.target.value)} className="filter-control mt-2" placeholder={placeholder} type={type} required /></label>;
}
