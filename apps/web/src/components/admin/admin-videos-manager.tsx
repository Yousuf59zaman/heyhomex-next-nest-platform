"use client";

import Link from "next/link";
import {
  CalendarDays,
  Check,
  Download,
  Eye,
  Film,
  ImagePlus,
  MapPin,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Search,
  Trash2,
  type LucideIcon,
  UploadCloud,
  Users,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type {
  AdminPermissions,
  AdminSimpleCmsItem,
  AdminSimpleCmsListResponse,
  AdminVideo,
  AdminVideoCategory,
  AdminVideoCategoryListResponse,
  AdminVideoListResponse,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

type AudienceId = 1 | 2 | 3;

interface VideoForm {
  title: string;
  duration: string;
  video_url: string;
  description: string;
  video_image: string;
  tag_ids: string[];
  category_ids: string[];
  user_type_ids: AudienceId[];
  latitude: string;
  longitude: string;
  address: string;
}

const audiences: Array<{ id: AudienceId; label: string }> = [
  { id: 1, label: "Kamaina" },
  { id: 2, label: "Investor" },
  { id: 3, label: "Military" },
];

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const newForm = (): VideoForm => ({
  title: "",
  duration: "",
  video_url: "",
  description: "",
  video_image: "",
  tag_ids: [],
  category_ids: [],
  user_type_ids: [],
  latitude: "",
  longitude: "",
  address: "",
});

const mediaSourcePattern = /^(?:https?:\/\/\S+|\/\S+|data:image\/)/i;

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  return Array.isArray(payload.message)
    ? payload.message.join(" ")
    : (payload.message ?? fallback);
};

const toForm = (item: AdminVideo): VideoForm => ({
  title: item.title,
  duration: item.duration ?? "",
  video_url: item.video_url,
  description: item.description ?? "",
  video_image: item.video_image ?? "",
  tag_ids: item.tag_ids,
  category_ids: item.category_ids,
  user_type_ids: item.user_type_ids,
  latitude: item.location ? String(item.location.latitude) : "",
  longitude: item.location ? String(item.location.longitude) : "",
  address: item.address ?? "",
});

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));

const fileAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Thumbnail could not be read."));
    reader.readAsDataURL(file);
  });

export function AdminVideosManager() {
  const [items, setItems] = useState<AdminVideo[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [categories, setCategories] = useState<AdminVideoCategory[]>([]);
  const [tags, setTags] = useState<AdminSimpleCmsItem[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [locationDraft, setLocationDraft] = useState("");
  const [location, setLocation] = useState("");
  const [audienceFilter, setAudienceFilter] = useState<AudienceId[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminVideo | null>(null);
  const [form, setForm] = useState<VideoForm>(newForm);
  const [preview, setPreview] = useState<AdminVideo | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminVideo | null>(null);

  const clearFeedback = () => {
    setMessage("");
    setIsError(false);
  };

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const query = new URLSearchParams({
        page: String(page),
        limit: "8",
      });
      if (search) query.set("search", search);
      if (location) query.set("location", location);
      for (const id of audienceFilter) {
        query.append("user_type_ids[]", String(id));
      }
      const response = await fetch(
        `/api/backend/admin/videos/list?${query.toString()}`,
        { cache: "no-store" },
      );
      const payload = (await response.json()) as
        | AdminVideoListResponse
        | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "message" in payload && payload.message
            ? payload.message
            : "Videos could not be loaded.",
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
        error instanceof Error ? error.message : "Videos could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [audienceFilter, location, page, search]);

  const loadReferences = useCallback(async () => {
    try {
      const [categoryResponse, tagResponse] = await Promise.all([
        fetch("/api/backend/categories/drop-down?page=1&length=100", {
          cache: "no-store",
        }),
        fetch("/api/backend/admin/tags/all", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            paginate: true,
            page: 1,
            length: 100,
            status: 1,
          }),
        }),
      ]);
      const categoryPayload =
        (await categoryResponse.json()) as AdminVideoCategoryListResponse;
      const tagPayload =
        (await tagResponse.json()) as AdminSimpleCmsListResponse;
      if (!categoryResponse.ok || !tagResponse.ok) {
        throw new Error("Video references could not be loaded.");
      }
      setCategories(
        categoryPayload.data.data.filter((item) => item.is_active === 1),
      );
      setTags(tagPayload.data.data.filter((item) => item.status === 1));
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Video references could not be loaded.",
      );
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadReferences(), 0);
    return () => window.clearTimeout(timer);
  }, [loadReferences]);

  const currentCounts = useMemo(
    () => ({
      published: items.filter((item) => item.status_label === "Published")
        .length,
      drafts: items.filter((item) => item.status_label === "Draft").length,
      audiences: new Set(items.flatMap((item) => item.user_type_ids)).size,
    }),
    [items],
  );

  const metrics: Array<{
    label: string;
    value: number;
    icon: LucideIcon;
    color: string;
  }> = [
    {
      label: "Total results",
      value: total,
      icon: Film,
      color: "bg-[#eeeaff] text-[#6d52f5]",
    },
    {
      label: "Published on page",
      value: currentCounts.published,
      icon: PlayCircle,
      color: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Drafts on page",
      value: currentCounts.drafts,
      icon: PauseCircle,
      color: "bg-slate-100 text-slate-600",
    },
    {
      label: "Audience groups",
      value: currentCounts.audiences,
      icon: Users,
      color: "bg-amber-50 text-amber-700",
    },
  ];

  const openCreate = () => {
    setEditing(null);
    setForm(newForm());
    clearFeedback();
    setDialogOpen(true);
  };

  const openEdit = (item: AdminVideo) => {
    setEditing(item);
    setForm(toForm(item));
    clearFeedback();
    setDialogOpen(true);
  };

  const toggleAudienceFilter = (id: AudienceId) => {
    setPage(1);
    setAudienceFilter((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  };

  const toggleFormAudience = (id: AudienceId) => {
    setForm((current) => ({
      ...current,
      user_type_ids: current.user_type_ids.includes(id)
        ? current.user_type_ids.filter((value) => value !== id)
        : [...current.user_type_ids, id],
    }));
  };

  const toggleReference = (
    field: "tag_ids" | "category_ids",
    id: string,
  ) => {
    setForm((current) => ({
      ...current,
      [field]: current[field].includes(id)
        ? current[field].filter((value) => value !== id)
        : [...current[field], id],
    }));
  };

  const chooseThumbnail = async (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(?:jpeg|png|webp)$/i.test(file.type)) {
      setIsError(true);
      setMessage("Thumbnail must be JPG, PNG, or WEBP.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setIsError(true);
      setMessage("Thumbnail must not exceed 2 MB.");
      return;
    }
    try {
      const videoImage = await fileAsDataUrl(file);
      setForm((current) => ({ ...current, video_image: videoImage }));
      clearFeedback();
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Thumbnail could not be read.",
      );
    }
  };

  const validate = () => {
    if (
      !form.title.trim() ||
      !form.duration.trim() ||
      !mediaSourcePattern.test(form.video_url.trim()) ||
      !form.description.trim()
    ) {
      return "Title, duration, a valid video URL/path, and description are required.";
    }
    if (
      form.video_image.trim() &&
      !mediaSourcePattern.test(form.video_image.trim())
    ) {
      return "Thumbnail must be a valid URL, application path, or uploaded image.";
    }
    const hasLatitude = Boolean(form.latitude.trim());
    const hasLongitude = Boolean(form.longitude.trim());
    if (hasLatitude !== hasLongitude) {
      return "Latitude and longitude must be entered together.";
    }
    if (hasLatitude) {
      const latitude = Number(form.latitude);
      const longitude = Number(form.longitude);
      if (
        !Number.isFinite(latitude) ||
        latitude < -90 ||
        latitude > 90 ||
        !Number.isFinite(longitude) ||
        longitude < -180 ||
        longitude > 180
      ) {
        return "Enter valid latitude (-90 to 90) and longitude (-180 to 180).";
      }
    }
    return "";
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const validationMessage = validate();
    if (validationMessage) {
      setIsError(true);
      setMessage(validationMessage);
      return;
    }
    setSaving(true);
    clearFeedback();
    try {
      const body = {
        channel_id: 1,
        title: form.title.trim(),
        duration: form.duration.trim(),
        video_url: form.video_url.trim(),
        description: form.description.trim(),
        ...(form.video_image.trim()
          ? { video_image: form.video_image.trim() }
          : {}),
        tag_ids: form.tag_ids,
        category_ids: form.category_ids,
        user_type_ids: form.user_type_ids,
        ...(form.latitude.trim()
          ? {
              latitude: Number(form.latitude),
              longitude: Number(form.longitude),
            }
          : {}),
        ...(form.address.trim() ? { address: form.address.trim() } : {}),
        ...(editing ? { _method: "PATCH" as const } : {}),
      };
      const response = await fetch(
        editing
          ? `/api/backend/admin/videos/${editing.id}/update`
          : "/api/backend/admin/videos/store",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!response.ok) {
        throw new Error(await readMessage(response, "Video could not be saved."));
      }
      const wasEditing = Boolean(editing);
      setDialogOpen(false);
      setEditing(null);
      if (!wasEditing && page !== 1) setPage(1);
      else await load();
      setMessage(
        wasEditing
          ? "Video details updated."
          : "Video created as a draft. Publish it when review is complete.",
      );
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Video could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  const setPublished = async (item: AdminVideo, published: boolean) => {
    setSaving(true);
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/videos/${item.id}/${published ? "publish" : "unpublish"}`,
        { method: "POST" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Video status could not be changed."),
        );
      }
      await load();
      setMessage(published ? "Video published." : "Video moved to draft.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Video status could not be changed.",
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
        `/api/backend/admin/videos/${pendingDelete.id}/delete`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Video could not be deleted."),
        );
      }
      setPendingDelete(null);
      await load();
      setMessage("Video deleted from the managed library.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Video could not be deleted.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Content management"
        title="Videos"
        description="Manage the source video library with audience targeting, categories, location metadata, previews, and a review-first publish workflow."
        icon={Film}
        action={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin-panel/videos/upload"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/25 px-4 text-sm font-bold text-white hover:bg-white/10"
            >
              <UploadCloud className="size-4" /> Upload center
            </Link>
            {permissions.add ? (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white"
              >
                <Plus className="size-4" /> Create video
              </button>
            ) : null}
          </div>
        }
      />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map(({ label, value, icon: MetricIcon, color }) => {
          return (
            <article
              key={label}
              className="flex items-center gap-4 rounded-2xl border border-[#e1e6ea] bg-white p-4 shadow-sm"
            >
              <span
                className={`grid size-11 shrink-0 place-items-center rounded-xl ${color}`}
              >
                <MetricIcon className="size-5" />
              </span>
              <div>
                <p className="text-2xl font-bold text-[#202930]">{value}</p>
                <p className="text-xs font-semibold text-[#77848e]">{label}</p>
              </div>
            </article>
          );
        })}
      </section>

      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            clearFeedback();
            setPage(1);
            setSearch(searchDraft.trim());
            setLocation(locationDraft.trim());
          }}
          className="grid gap-3 lg:grid-cols-[minmax(220px,1fr)_minmax(190px,.7fr)_auto]"
        >
          <label className="relative">
            <span className="sr-only">Search videos</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="Search title, description, or address…"
            />
          </label>
          <label className="relative">
            <span className="sr-only">Filter video location</span>
            <MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={locationDraft}
              onChange={(event) => setLocationDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="City, state, or address"
            />
          </label>
          <button
            type="submit"
            className="rounded-xl bg-[#1d1f23] px-5 py-3 text-sm font-semibold text-white"
          >
            Apply filters
          </button>
        </form>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-bold uppercase tracking-[0.12em] text-[#87939c]">
            Audience
          </span>
          {audiences.map((audience) => {
            const selected = audienceFilter.includes(audience.id);
            return (
              <button
                key={audience.id}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleAudienceFilter(audience.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  selected
                    ? "border-[#7b61ff] bg-[#eeeaff] text-[#634bd7]"
                    : "border-[#dfe4e8] text-[#61707b] hover:border-[#9e8df0]"
                }`}
              >
                {selected ? <Check className="mr-1 inline size-3" /> : null}
                {audience.label}
              </button>
            );
          })}
          {search || location || audienceFilter.length ? (
            <button
              type="button"
              onClick={() => {
                setSearchDraft("");
                setSearch("");
                setLocationDraft("");
                setLocation("");
                setAudienceFilter([]);
                setPage(1);
              }}
              className="ml-auto text-xs font-bold text-[#6d52f5]"
            >
              Clear all
            </button>
          ) : null}
        </div>
        {message ? (
          <p
            role={isError ? "alert" : "status"}
            className={`mt-3 rounded-xl px-3 py-2 text-sm ${
              isError
                ? "bg-red-50 text-red-700"
                : "bg-emerald-50 text-emerald-800"
            }`}
          >
            {message}
          </p>
        ) : null}
      </section>

      {loading ? (
        <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div
              key={index}
              className="h-[350px] animate-pulse rounded-3xl bg-[#e9edf0]"
            />
          ))}
        </section>
      ) : items.length ? (
        <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {items.map((item) => (
            <article
              key={item.id}
              className="group overflow-hidden rounded-3xl border border-[#e0e5e9] bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
            >
              <div
                className="relative h-44 bg-[#252a2f] bg-cover bg-center"
                style={
                  item.video_image
                    ? { backgroundImage: `url(${JSON.stringify(item.video_image).slice(1, -1)})` }
                    : undefined
                }
              >
                {!item.video_image ? (
                  <Film className="absolute left-1/2 top-1/2 size-10 -translate-x-1/2 -translate-y-1/2 text-white/35" />
                ) : null}
                <button
                  type="button"
                  aria-label={`Preview ${item.title}`}
                  onClick={() => setPreview(item)}
                  className="absolute inset-0 grid place-items-center bg-black/15 transition hover:bg-black/35"
                >
                  <span className="grid size-12 place-items-center rounded-full bg-white/95 text-[#292f35] shadow-lg">
                    <PlayCircle className="size-7" />
                  </span>
                </button>
                <span
                  className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-white shadow ${
                    item.status_label === "Published"
                      ? "bg-emerald-600"
                      : "bg-slate-600"
                  }`}
                >
                  {item.status_label}
                </span>
                <span className="absolute bottom-3 right-3 rounded-lg bg-black/75 px-2 py-1 text-xs font-bold text-white">
                  {item.duration}
                </span>
              </div>
              <div className="p-4">
                <h2 className="line-clamp-2 min-h-12 text-lg font-bold leading-6 text-[#232b31]">
                  {item.title}
                </h2>
                <div className="mt-2 flex items-center gap-2 text-xs text-[#77848e]">
                  <CalendarDays className="size-3.5" />
                  {formatDate(item.created_at)}
                </div>
                <p className="mt-2 flex min-h-9 items-start gap-1.5 text-xs leading-5 text-[#687681]">
                  <MapPin className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                  <span className="line-clamp-2">
                    {item.address ??
                      (item.location
                        ? `${item.location.latitude.toFixed(4)}, ${item.location.longitude.toFixed(4)}`
                        : "No location supplied")}
                  </span>
                </p>
                <div className="mt-3 flex min-h-6 flex-wrap gap-1">
                  {item.user_types.length ? (
                    item.user_types.map((audience) => (
                      <span
                        key={audience.id}
                        className="rounded-full bg-[#f0edff] px-2 py-1 text-[10px] font-bold text-[#6650d8]"
                      >
                        {audience.name}
                      </span>
                    ))
                  ) : (
                    <span className="text-[11px] text-[#929ca4]">
                      All audiences
                    </span>
                  )}
                </div>
                <div className="mt-4 grid grid-cols-5 gap-1.5 border-t border-[#edf0f2] pt-3">
                  <button
                    type="button"
                    onClick={() => setPreview(item)}
                    aria-label={`Show ${item.title}`}
                    title="Show video"
                    className="grid h-9 place-items-center rounded-lg bg-[#f3f5f7] text-[#586773] hover:bg-[#e8ecef]"
                  >
                    <Eye className="size-4" />
                  </button>
                  <a
                    href={item.video_url}
                    download
                    aria-label={`Download ${item.title}`}
                    title="Download"
                    className="grid h-9 place-items-center rounded-lg bg-[#f3f5f7] text-[#586773] hover:bg-[#e8ecef]"
                  >
                    <Download className="size-4" />
                  </a>
                  <button
                    type="button"
                    disabled={!permissions.edit || saving}
                    onClick={() => openEdit(item)}
                    aria-label={`Edit ${item.title}`}
                    title="Edit"
                    className="grid h-9 place-items-center rounded-lg bg-[#f0edff] text-[#674edb] disabled:opacity-40"
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    type="button"
                    disabled={!permissions.edit || saving}
                    onClick={() =>
                      void setPublished(
                        item,
                        item.status_label !== "Published",
                      )
                    }
                    aria-label={`${
                      item.status_label === "Published" ? "Unpublish" : "Publish"
                    } ${item.title}`}
                    title={
                      item.status_label === "Published" ? "Unpublish" : "Publish"
                    }
                    className="grid h-9 place-items-center rounded-lg bg-emerald-50 text-emerald-700 disabled:opacity-40"
                  >
                    {item.status_label === "Published" ? (
                      <PauseCircle className="size-4" />
                    ) : (
                      <PlayCircle className="size-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={!permissions.delete || saving}
                    onClick={() => setPendingDelete(item)}
                    aria-label={`Delete ${item.title}`}
                    title="Delete"
                    className="grid h-9 place-items-center rounded-lg bg-red-50 text-red-600 disabled:opacity-40"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <section className="empty-panel">
          <Film className="mx-auto mb-3 size-10 text-[#9aa4ac]" />
          <h2 className="text-lg font-bold text-[#34414b]">No videos found</h2>
          <p className="mt-1 text-sm">
            Adjust the filters or create a managed video draft.
          </p>
        </section>
      )}

      <nav
        aria-label="Video pagination"
        className="flex items-center justify-between gap-3"
      >
        <p className="text-sm text-[#74818c]">
          Page {page} of {lastPage} · {total} results
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className="pagination-link disabled:opacity-40"
            disabled={page <= 1 || loading}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            Previous
          </button>
          <button
            type="button"
            className="pagination-link disabled:opacity-40"
            disabled={page >= lastPage || loading}
            onClick={() => setPage((value) => Math.min(lastPage, value + 1))}
          >
            Next
          </button>
        </div>
      </nav>

      {dialogOpen ? (
        <div className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-black/55 p-4">
          <form
            onSubmit={save}
            role="dialog"
            aria-modal="true"
            aria-labelledby="video-form-title"
            className="my-6 w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-[#e6eaed] bg-[#1d1f23] px-5 py-4 text-white sm:px-7">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a79bf3]">
                  Managed library
                </p>
                <h2 id="video-form-title" className="mt-1 text-xl font-bold">
                  {editing ? "Edit video" : "Create video"}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close video form"
                onClick={() => setDialogOpen(false)}
                className="rounded-xl p-2 hover:bg-white/10"
              >
                <X className="size-5" />
              </button>
            </header>
            <div className="max-h-[76vh] space-y-6 overflow-y-auto p-5 sm:p-7">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="md:col-span-2">
                  <span className="mb-1.5 block text-sm font-bold text-[#34414b]">
                    Title <span className="text-red-500">*</span>
                  </span>
                  <input
                    required
                    maxLength={200}
                    value={form.title}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        title: event.target.value,
                      }))
                    }
                    className="filter-control"
                    placeholder="e.g. 2026 Oahu Market Guide"
                  />
                </label>
                <label>
                  <span className="mb-1.5 block text-sm font-bold text-[#34414b]">
                    Duration (minutes) <span className="text-red-500">*</span>
                  </span>
                  <input
                    required
                    value={form.duration}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        duration: event.target.value,
                      }))
                    }
                    className="filter-control"
                    placeholder="e.g. 12 or 08:42"
                  />
                </label>
                <label>
                  <span className="mb-1.5 block text-sm font-bold text-[#34414b]">
                    Video URL <span className="text-red-500">*</span>
                  </span>
                  <input
                    required
                    value={form.video_url}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        video_url: event.target.value,
                      }))
                    }
                    className="filter-control"
                    placeholder="https://… or /video/clip.mp4"
                  />
                </label>
                <label className="md:col-span-2">
                  <span className="mb-1.5 block text-sm font-bold text-[#34414b]">
                    Description <span className="text-red-500">*</span>
                  </span>
                  <textarea
                    required
                    rows={4}
                    maxLength={5000}
                    value={form.description}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        description: event.target.value,
                      }))
                    }
                    className="filter-control resize-y"
                    placeholder="What will viewers learn from this video?"
                  />
                </label>
              </div>

              <fieldset>
                <legend className="text-sm font-bold text-[#34414b]">
                  Audience access
                </legend>
                <p className="mt-1 text-xs text-[#7a8791]">
                  Leave empty to make the item suitable for every learner group.
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {audiences.map((audience) => (
                    <label
                      key={audience.id}
                      className="flex items-center gap-3 rounded-xl border border-[#dfe4e8] p-3 text-sm font-semibold text-[#4b5964]"
                    >
                      <input
                        type="checkbox"
                        checked={form.user_type_ids.includes(audience.id)}
                        onChange={() => toggleFormAudience(audience.id)}
                        className="size-4 accent-[#7b61ff]"
                      />
                      {audience.label}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="grid gap-5 md:grid-cols-2">
                <fieldset>
                  <legend className="text-sm font-bold text-[#34414b]">
                    Tags
                  </legend>
                  <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-[#dfe4e8] p-2">
                    {tags.length ? (
                      tags.map((tag) => (
                        <label
                          key={tag.id}
                          className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-[#f6f7f8]"
                        >
                          <input
                            type="checkbox"
                            checked={form.tag_ids.includes(tag.id)}
                            onChange={() => toggleReference("tag_ids", tag.id)}
                            className="size-4 accent-[#7b61ff]"
                          />
                          {tag.tag_title}
                        </label>
                      ))
                    ) : (
                      <p className="p-2 text-xs text-[#84909a]">
                        No active tags available.
                      </p>
                    )}
                  </div>
                </fieldset>
                <fieldset>
                  <legend className="text-sm font-bold text-[#34414b]">
                    Categories
                  </legend>
                  <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-[#dfe4e8] p-2">
                    {categories.length ? (
                      categories.map((category) => (
                        <label
                          key={category.id}
                          className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-[#f6f7f8]"
                        >
                          <input
                            type="checkbox"
                            checked={form.category_ids.includes(category.id)}
                            onChange={() =>
                              toggleReference("category_ids", category.id)
                            }
                            className="size-4 accent-[#7b61ff]"
                          />
                          {category.name}
                        </label>
                      ))
                    ) : (
                      <p className="p-2 text-xs text-[#84909a]">
                        No active categories available.
                      </p>
                    )}
                  </div>
                </fieldset>
              </div>

              <section className="rounded-2xl bg-[#f7f8f9] p-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#34414b]">
                  <MapPin className="size-4 text-emerald-600" /> Optional map
                  metadata
                </h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label>
                    <span className="mb-1 block text-xs font-semibold text-[#61707b]">
                      Latitude
                    </span>
                    <input
                      inputMode="decimal"
                      value={form.latitude}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          latitude: event.target.value,
                        }))
                      }
                      className="filter-control"
                      placeholder="21.3134509"
                    />
                  </label>
                  <label>
                    <span className="mb-1 block text-xs font-semibold text-[#61707b]">
                      Longitude
                    </span>
                    <input
                      inputMode="decimal"
                      value={form.longitude}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          longitude: event.target.value,
                        }))
                      }
                      className="filter-control"
                      placeholder="-158.0156479"
                    />
                  </label>
                  <label className="sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold text-[#61707b]">
                      Address
                    </span>
                    <input
                      maxLength={500}
                      value={form.address}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          address: event.target.value,
                        }))
                      }
                      className="filter-control"
                      placeholder="92-1291 Palahia Street, Kapolei, HI"
                    />
                  </label>
                </div>
              </section>

              <section className="grid gap-4 rounded-2xl border border-[#e0e5e9] p-4 md:grid-cols-[220px_1fr]">
                <div
                  className="grid h-36 place-items-center overflow-hidden rounded-xl bg-[#252a2f] bg-cover bg-center"
                  style={
                    form.video_image
                      ? {
                          backgroundImage: `url(${JSON.stringify(form.video_image).slice(1, -1)})`,
                        }
                      : undefined
                  }
                >
                  {!form.video_image ? (
                    <ImagePlus className="size-9 text-white/35" />
                  ) : null}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#34414b]">
                    Video thumbnail
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-[#7a8791]">
                    JPG, PNG, or WEBP up to 2 MB. You can also paste an HTTPS or
                    application image path.
                  </p>
                  <label className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl bg-[#eeeaff] px-4 text-xs font-bold text-[#634bd7]">
                    <ImagePlus className="size-4" /> Choose thumbnail
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(event) =>
                        void chooseThumbnail(event.target.files?.[0])
                      }
                    />
                  </label>
                  <input
                    aria-label="Thumbnail URL or path"
                    value={form.video_image.startsWith("data:") ? "" : form.video_image}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        video_image: event.target.value,
                      }))
                    }
                    className="filter-control mt-3"
                    placeholder="/images/video-cover.webp or https://…"
                  />
                </div>
              </section>
            </div>
            <footer className="flex flex-wrap justify-end gap-2 border-t border-[#e6eaed] bg-[#f8f9fa] px-5 py-4 sm:px-7">
              <button
                type="button"
                disabled={saving}
                onClick={() => setDialogOpen(false)}
                className="h-11 rounded-xl border border-[#d7dde2] px-5 text-sm font-bold text-[#5d6b76]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-11 rounded-xl bg-[#7b61ff] px-6 text-sm font-bold text-white disabled:opacity-50"
              >
                {saving
                  ? "Saving…"
                  : editing
                    ? "Save changes"
                    : "Create draft"}
              </button>
            </footer>
          </form>
        </div>
      ) : null}

      {preview ? (
        <div className="fixed inset-0 z-[90] grid place-items-center overflow-y-auto bg-black/70 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="video-preview-title"
            className="my-6 w-full max-w-3xl overflow-hidden rounded-3xl bg-white shadow-2xl"
          >
            <div className="relative bg-black">
              <video
                key={preview.video_url}
                controls
                preload="metadata"
                poster={preview.video_image ?? undefined}
                className="aspect-video w-full"
              >
                <source src={preview.video_url} />
                Your browser does not support embedded video playback.
              </video>
              <button
                type="button"
                aria-label="Close video preview"
                onClick={() => setPreview(null)}
                className="absolute right-3 top-3 rounded-full bg-black/70 p-2 text-white"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7b61ff]">
                    {preview.duration} · {preview.status_label}
                  </p>
                  <h2
                    id="video-preview-title"
                    className="mt-1 text-2xl font-bold text-[#222a30]"
                  >
                    {preview.title}
                  </h2>
                </div>
                <a
                  href={preview.video_url}
                  download
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#eeeaff] px-4 text-sm font-bold text-[#634bd7]"
                >
                  <Download className="size-4" /> Download
                </a>
              </div>
              <p className="mt-4 whitespace-pre-line text-sm leading-7 text-[#5d6b76]">
                {preview.description}
              </p>
              {preview.address || preview.location ? (
                <p className="mt-4 flex items-start gap-2 rounded-xl bg-[#f5f7f8] p-3 text-sm text-[#53616d]">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  {preview.address ??
                    `${preview.location!.latitude}, ${preview.location!.longitude}`}
                </p>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}

      {pendingDelete ? (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-black/55 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-video-title"
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
          >
            <span className="grid size-12 place-items-center rounded-2xl bg-red-50 text-red-600">
              <Trash2 className="size-6" />
            </span>
            <h2
              id="delete-video-title"
              className="mt-4 text-xl font-bold text-[#202930]"
            >
              Delete managed video?
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#687681]">
              “{pendingDelete.title}” will disappear from admin results and all
              public video views.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setPendingDelete(null)}
                className="h-10 rounded-xl border border-[#d8dee3] px-4 text-sm font-bold text-[#596873]"
              >
                Keep video
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void remove()}
                className="h-10 rounded-xl bg-red-600 px-4 text-sm font-bold text-white disabled:opacity-50"
              >
                {saving ? "Deleting…" : "Delete video"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
