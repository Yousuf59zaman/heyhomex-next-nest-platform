"use client";

import {
  BriefcaseBusiness,
  CalendarDays,
  ExternalLink,
  Eye,
  FileText,
  GraduationCap,
  ImagePlus,
  Newspaper,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type {
  AdminCmsContentCategory,
  AdminCmsContentCategoryResponse,
  AdminCmsContentItem,
  AdminCmsContentListResponse,
  AdminCmsContentResource,
  AdminPermissions,
  AdminSimpleCmsListResponse,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

interface ResourceConfig {
  title: string;
  singular: string;
  eyebrow: string;
  description: string;
  categoryEndpoint: string;
  grouped: boolean;
  icon: LucideIcon;
}

const resourceConfigs: Record<AdminCmsContentResource, ResourceConfig> = {
  events: {
    title: "Events",
    singular: "Event",
    eyebrow: "Community calendar",
    description:
      "Create events, maintain one or more dated venue sessions, and control what is published across the source CMS workflow.",
    categoryEndpoint: "event-categories",
    grouped: false,
    icon: CalendarDays,
  },
  news: {
    title: "News",
    singular: "News item",
    eyebrow: "Editorial CMS",
    description:
      "Publish categorized stories with headline placement, external-link support, media, and complete social and search metadata.",
    categoryEndpoint: "news-categories",
    grouped: true,
    icon: Newspaper,
  },
  portfolios: {
    title: "Portfolios",
    singular: "Portfolio",
    eyebrow: "Case-study CMS",
    description:
      "Manage categorized client stories, completion details, project links, media, and the technologies used for each outcome.",
    categoryEndpoint: "portfolio-categories",
    grouped: true,
    icon: BriefcaseBusiness,
  },
  tutorials: {
    title: "Tutorials",
    singular: "Tutorial",
    eyebrow: "Learning CMS",
    description:
      "Organize learning resources with image or PDF covers, safe embed-source storage, categories, and publishing controls.",
    categoryEndpoint: "tutorial-categories",
    grouped: true,
    icon: GraduationCap,
  },
};

interface EventDetailForm {
  year_id: string;
  venue: string;
  start_date: string;
  end_date: string;
  status: 0 | 1;
}

interface CmsContentForm {
  title: string;
  slug: string;
  category_id: string;
  status: 0 | 1;
  photo: string;
  thumbnail_image: string;
  description: string;
  news_dtl: string;
  is_external: 0 | 1;
  external_url: string;
  on_headline: 0 | 1;
  is_seo: 0 | 1;
  client_name: string;
  project_url: string;
  completion_date: string;
  technologies: string;
  cover_photo: string;
  embed_code: string;
  details: EventDetailForm[];
  og_title: string;
  og_description: string;
  og_image: string;
  og_image_alt: string;
  og_url: string;
  og_type: string;
  og_locale: string;
  twitter_card: string;
  twitter_title: string;
  twitter_site: string;
  twitter_description: string;
  twitter_image: string;
  twitter_image_alt: string;
  twitter_creator: string;
  keywords: string;
  robots: string;
  author: string;
  publisher: string;
  canonical: string;
}

type MediaField = "photo" | "thumbnail_image" | "cover_photo";
type SeoStringField =
  | "description"
  | "og_title"
  | "og_description"
  | "og_image"
  | "og_image_alt"
  | "og_url"
  | "og_type"
  | "og_locale"
  | "twitter_card"
  | "twitter_title"
  | "twitter_site"
  | "twitter_description"
  | "twitter_image"
  | "twitter_image_alt"
  | "twitter_creator"
  | "keywords"
  | "robots"
  | "author"
  | "publisher"
  | "canonical";

const seoFields: Array<{
  field: SeoStringField;
  label: string;
  placeholder: string;
}> = [
  {
    field: "description",
    label: "Meta description",
    placeholder: "Concise search-result summary",
  },
  { field: "og_title", label: "Open Graph title", placeholder: "OG title" },
  {
    field: "og_description",
    label: "Open Graph description",
    placeholder: "Social sharing summary",
  },
  { field: "og_image", label: "Open Graph image", placeholder: "URL or path" },
  {
    field: "og_image_alt",
    label: "Open Graph image alt",
    placeholder: "Accessible image description",
  },
  { field: "og_url", label: "Open Graph URL", placeholder: "https://…" },
  { field: "og_type", label: "Open Graph type", placeholder: "article" },
  { field: "og_locale", label: "Open Graph locale", placeholder: "en_US" },
  {
    field: "twitter_card",
    label: "X/Twitter card",
    placeholder: "summary_large_image",
  },
  {
    field: "twitter_title",
    label: "X/Twitter title",
    placeholder: "Card title",
  },
  { field: "twitter_site", label: "X/Twitter site", placeholder: "@site" },
  {
    field: "twitter_description",
    label: "X/Twitter description",
    placeholder: "Card summary",
  },
  {
    field: "twitter_image",
    label: "X/Twitter image",
    placeholder: "URL or path",
  },
  {
    field: "twitter_image_alt",
    label: "X/Twitter image alt",
    placeholder: "Accessible image description",
  },
  {
    field: "twitter_creator",
    label: "X/Twitter creator",
    placeholder: "@creator",
  },
  {
    field: "keywords",
    label: "Keywords",
    placeholder: "Comma-separated terms",
  },
  { field: "robots", label: "Robots", placeholder: "index,follow" },
  { field: "author", label: "Author", placeholder: "Content author" },
  { field: "publisher", label: "Publisher", placeholder: "Publisher name" },
  { field: "canonical", label: "Canonical URL", placeholder: "https://…" },
];

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const emptyDetail = (): EventDetailForm => ({
  year_id: "",
  venue: "",
  start_date: "",
  end_date: "",
  status: 1,
});

const emptyForm = (resource: AdminCmsContentResource): CmsContentForm => ({
  title: "",
  slug: "",
  category_id: "",
  status: 0,
  photo: "",
  thumbnail_image: "",
  description: "",
  news_dtl: "",
  is_external: 0,
  external_url: "",
  on_headline: 0,
  is_seo: 0,
  client_name: "",
  project_url: "",
  completion_date: "",
  technologies: "",
  cover_photo: "",
  embed_code: "",
  details: resource === "events" ? [emptyDetail()] : [],
  og_title: "",
  og_description: "",
  og_image: "",
  og_image_alt: "",
  og_url: "",
  og_type: "",
  og_locale: "",
  twitter_card: "",
  twitter_title: "",
  twitter_site: "",
  twitter_description: "",
  twitter_image: "",
  twitter_image_alt: "",
  twitter_creator: "",
  keywords: "",
  robots: "",
  author: "",
  publisher: "",
  canonical: "",
});

const slugify = (value: string) =>
  value
    .toLocaleLowerCase("en-US")
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const inputDateTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};

const toForm = (
  resource: AdminCmsContentResource,
  item: AdminCmsContentItem,
): CmsContentForm => ({
  ...emptyForm(resource),
  title: item.title,
  slug: item.slug,
  category_id: item.category_id ?? item.cat_id,
  status: item.status,
  photo: item.photo ?? "",
  thumbnail_image: item.thumbnail_image ?? "",
  description: item.description ?? "",
  news_dtl: item.news_dtl ?? "",
  is_external: item.is_external ?? 0,
  external_url: item.external_url ?? "",
  on_headline: item.on_headline ?? 0,
  is_seo: item.is_seo ?? 0,
  client_name: item.client_name ?? "",
  project_url: item.project_url ?? "",
  completion_date: item.completion_date?.slice(0, 10) ?? "",
  technologies: item.technologies ?? "",
  cover_photo: item.cover_photo ?? "",
  embed_code: item.embed_code ?? "",
  details:
    item.details?.map((detail) => ({
      year_id: detail.year_id,
      venue: detail.venue,
      start_date: inputDateTime(detail.start_date),
      end_date: inputDateTime(detail.end_date),
      status: detail.status,
    })) ?? (resource === "events" ? [emptyDetail()] : []),
  og_title: item.og_title ?? "",
  og_description: item.og_description ?? "",
  og_image: item.og_image ?? "",
  og_image_alt: item.og_image_alt ?? "",
  og_url: item.og_url ?? "",
  og_type: item.og_type ?? "",
  og_locale: item.og_locale ?? "",
  twitter_card: item.twitter_card ?? "",
  twitter_title: item.twitter_title ?? "",
  twitter_site: item.twitter_site ?? "",
  twitter_description: item.twitter_description ?? "",
  twitter_image: item.twitter_image ?? "",
  twitter_image_alt: item.twitter_image_alt ?? "",
  twitter_creator: item.twitter_creator ?? "",
  keywords: item.keywords ?? "",
  robots: item.robots ?? "",
  author: item.author ?? "",
  publisher: item.publisher ?? "",
  canonical: item.canonical ?? "",
});

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json().catch(() => ({}))) as {
    message?: string | string[];
  };
  if (Array.isArray(payload.message)) return payload.message.join(" ");
  return payload.message ?? fallback;
};

const fileAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () =>
      reject(new Error("The selected file could not be read."));
    reader.readAsDataURL(file);
  });

const mediaPattern =
  /^(?:https?:\/\/\S+|\/\S+|data:(?:image\/|application\/pdf))/i;
const webUrlPattern = /^https?:\/\/\S+$/i;

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));

const shortText = (value: string | null | undefined, limit = 100) => {
  const normalized = value
    ?.replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) return "No summary provided";
  return normalized.length > limit
    ? `${normalized.slice(0, limit).trim()}…`
    : normalized;
};

export function AdminCmsContentManager({
  resource,
}: {
  resource: AdminCmsContentResource;
}) {
  const config = resourceConfigs[resource];
  const HeaderIcon = config.icon;
  const [items, setItems] = useState<AdminCmsContentItem[]>([]);
  const [categories, setCategories] = useState<AdminCmsContentCategory[]>([]);
  const [years, setYears] = useState<Array<{ id: string; year: string }>>([]);
  const [permissions, setPermissions] = useState(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCmsContentItem | null>(null);
  const [form, setForm] = useState<CmsContentForm>(() => emptyForm(resource));
  const [preview, setPreview] = useState<AdminCmsContentItem | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<AdminCmsContentItem | null>(null);

  const clearFeedback = () => {
    setMessage("");
    setIsError(false);
  };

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
          ...(search ? { search } : {}),
          ...(status !== "" ? { status: Number(status) } : {}),
          ...(trashed ? { trashed: "only" } : {}),
        }),
        cache: "no-store",
      });
      const payload = (await response.json()) as
        AdminCmsContentListResponse | { message?: string | string[] };
      if (!response.ok || !("data" in payload)) {
        const fallback = `${config.title} could not be loaded.`;
        const apiMessage = "message" in payload ? payload.message : undefined;
        throw new Error(
          Array.isArray(apiMessage)
            ? apiMessage.join(" ")
            : (apiMessage ?? fallback),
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
  }, [config.title, page, resource, search, status, trashed]);

  const loadReferences = useCallback(async () => {
    try {
      const categoryResponse = await fetch(
        `/api/backend/admin/${config.categoryEndpoint}`,
        { cache: "no-store" },
      );
      const categoryPayload =
        (await categoryResponse.json()) as AdminCmsContentCategoryResponse;
      if (!categoryResponse.ok) {
        throw new Error("Content categories could not be loaded.");
      }
      setCategories(categoryPayload.data);
      if (resource === "events") {
        const yearResponse = await fetch("/api/backend/admin/years/all", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            paginate: false,
            page: 1,
            length: 100,
            status: 1,
          }),
          cache: "no-store",
        });
        const yearPayload =
          (await yearResponse.json()) as AdminSimpleCmsListResponse;
        if (!yearResponse.ok) {
          throw new Error("Event years could not be loaded.");
        }
        setYears(
          yearPayload.data.data.map((item) => ({
            id: item.id,
            year: item.year ?? item.name ?? "Year",
          })),
        );
      }
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Content references could not be loaded.",
      );
    }
  }, [config.categoryEndpoint, resource]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadReferences(), 0);
    return () => window.clearTimeout(timer);
  }, [loadReferences]);

  const groups = useMemo(() => {
    if (!config.grouped) return [{ title: "All events", records: items }];
    const grouped = new Map<string, AdminCmsContentItem[]>();
    for (const item of items) {
      const key = item.category.title;
      grouped.set(key, [...(grouped.get(key) ?? []), item]);
    }
    return [...grouped.entries()].map(([title, records]) => ({
      title,
      records,
    }));
  }, [config.grouped, items]);

  const activeOnPage = items.filter((item) => item.status === 1).length;
  const categoryCount = new Set(items.map((item) => item.category_id)).size;

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm(resource));
    clearFeedback();
    setDialogOpen(true);
  };

  const openEdit = (item: AdminCmsContentItem) => {
    setEditing(item);
    setForm(toForm(resource, item));
    clearFeedback();
    setDialogOpen(true);
  };

  const chooseMedia = async (field: MediaField, file: File | undefined) => {
    if (!file) return;
    const tutorialCover = resource === "tutorials" && field === "cover_photo";
    const validType = tutorialCover
      ? /^(?:image\/(?:jpeg|png|webp|gif)|application\/pdf)$/i.test(file.type)
      : /^image\/(?:jpeg|png|webp|gif)$/i.test(file.type);
    const maxSize = tutorialCover ? 25 * 1024 * 1024 : 2 * 1024 * 1024;
    if (!validType) {
      setIsError(true);
      setMessage(
        tutorialCover
          ? "Tutorial covers must be JPG, PNG, WEBP, GIF, or PDF."
          : "Images must be JPG, PNG, WEBP, or GIF.",
      );
      return;
    }
    if (file.size > maxSize) {
      setIsError(true);
      setMessage(
        tutorialCover
          ? "Tutorial covers must not exceed 25 MB."
          : "Images must not exceed 2 MB.",
      );
      return;
    }
    try {
      const value = await fileAsDataUrl(file);
      setForm((current) => ({ ...current, [field]: value }));
      clearFeedback();
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "The selected file could not be read.",
      );
    }
  };

  const validate = () => {
    if (!form.title.trim() || !form.category_id || !form.slug.trim()) {
      return "Title, slug, and category are required.";
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug.trim())) {
      return "Slug must contain lowercase letters, numbers, and single hyphens only.";
    }
    const mediaValues = [
      form.photo,
      form.thumbnail_image,
      form.cover_photo,
    ].filter(Boolean);
    if (mediaValues.some((value) => !mediaPattern.test(value.trim()))) {
      return "Media fields must use an HTTP URL, an application path, or an uploaded file.";
    }
    if (resource === "events") {
      if (!form.description.trim() || form.details.length === 0) {
        return "Event description and at least one dated session are required.";
      }
      for (const detail of form.details) {
        if (
          !detail.year_id ||
          !detail.venue.trim() ||
          !detail.start_date ||
          !detail.end_date
        ) {
          return "Every event session needs a year, venue, start date, and end date.";
        }
        if (new Date(detail.end_date) <= new Date(detail.start_date)) {
          return "Every event end date must be later than its start date.";
        }
      }
    }
    if (resource === "news") {
      if (!form.news_dtl.trim()) return "News details are required.";
      if (
        form.is_external === 1 &&
        !webUrlPattern.test(form.external_url.trim())
      ) {
        return "External news requires a complete HTTP or HTTPS URL.";
      }
    }
    if (resource === "portfolios") {
      if (
        !form.description.trim() ||
        !form.client_name.trim() ||
        !webUrlPattern.test(form.project_url.trim()) ||
        !form.completion_date ||
        !form.technologies.trim()
      ) {
        return "Portfolio description, client, HTTP project URL, completion date, and technologies are required.";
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
    const common: Record<string, unknown> = {
      title: form.title.trim(),
      slug: form.slug.trim(),
      ...(resource === "events"
        ? { category_id: form.category_id }
        : { cat_id: form.category_id }),
      status: form.status,
    };
    let payload: Record<string, unknown> = common;
    if (resource === "events") {
      payload = {
        ...common,
        ...(form.photo.trim() ? { photo: form.photo.trim() } : {}),
        description: form.description.trim(),
        details: form.details.map((detail) => ({
          ...detail,
          venue: detail.venue.trim(),
          start_date: new Date(detail.start_date).toISOString(),
          end_date: new Date(detail.end_date).toISOString(),
        })),
      };
    }
    if (resource === "news") {
      const seo = Object.fromEntries(
        seoFields.flatMap(({ field }) => {
          const value = form[field].trim();
          return value ? [[field, value]] : [];
        }),
      );
      payload = {
        ...common,
        ...(form.photo.trim() ? { photo: form.photo.trim() } : {}),
        ...(form.thumbnail_image.trim()
          ? { thumbnail_image: form.thumbnail_image.trim() }
          : {}),
        news_dtl: form.news_dtl.trim(),
        is_external: form.is_external,
        ...(form.external_url.trim()
          ? { external_url: form.external_url.trim() }
          : {}),
        on_headline: form.on_headline,
        is_seo: form.is_seo,
        ...(form.is_seo === 1 ? seo : {}),
      };
    }
    if (resource === "portfolios") {
      payload = {
        ...common,
        ...(form.photo.trim() ? { photo: form.photo.trim() } : {}),
        description: form.description.trim(),
        client_name: form.client_name.trim(),
        project_url: form.project_url.trim(),
        completion_date: form.completion_date,
        technologies: form.technologies.trim(),
      };
    }
    if (resource === "tutorials") {
      payload = {
        ...common,
        ...(form.cover_photo.trim()
          ? { cover_photo: form.cover_photo.trim() }
          : {}),
        ...(form.embed_code.trim()
          ? { embed_code: form.embed_code.trim() }
          : {}),
      };
    }

    try {
      const response = await fetch(
        `/api/backend/admin/${resource}${editing ? `/${editing.id}` : ""}`,
        {
          method: editing ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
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
            `${config.singular} could not be moved to trash.`,
          ),
        );
      }
      setPendingDelete(null);
      if (items.length === 1 && page > 1) setPage((value) => value - 1);
      else await load();
      setMessage(`${config.singular} moved to trash.`);
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : `${config.singular} could not be moved to trash.`,
      );
    } finally {
      setSaving(false);
    }
  };

  const restore = async (item: AdminCmsContentItem) => {
    setSaving(true);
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
      if (items.length === 1 && page > 1) setPage((value) => value - 1);
      else await load();
      setMessage(`${config.singular} restored.`);
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : `${config.singular} could not be restored.`,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow={config.eyebrow}
        title={config.title}
        description={config.description}
        icon={HeaderIcon}
        action={
          permissions.add && !trashed ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white hover:bg-[#6d52f5]"
            >
              <Plus className="size-4" /> Add {config.singular.toLowerCase()}
            </button>
          ) : undefined
        }
      />

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Total results", value: total, icon: FileText },
          { label: "Active on page", value: activeOnPage, icon: HeaderIcon },
          {
            label: "Categories on page",
            value: categoryCount,
            icon: BriefcaseBusiness,
          },
        ].map(({ label, value, icon: MetricIcon }) => (
          <article
            key={label}
            className="flex items-center gap-4 rounded-2xl border border-[#e1e6ea] bg-white p-4 shadow-sm"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#eeeaff] text-[#6d52f5]">
              <MetricIcon className="size-5" />
            </span>
            <div>
              <p className="text-2xl font-bold text-[#202930]">{value}</p>
              <p className="text-xs font-semibold text-[#77848e]">{label}</p>
            </div>
          </article>
        ))}
      </section>

      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            clearFeedback();
            setPage(1);
            setSearch(searchDraft.trim());
          }}
          className="grid gap-3 md:grid-cols-[minmax(240px,1fr)_180px_160px_auto]"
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
            aria-label="Filter by status"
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
            className={`rounded-xl border px-4 text-sm font-semibold ${
              trashed
                ? "border-[#7b61ff] bg-[#f0edff] text-[#654ae2]"
                : "border-[#dfe4e8]"
            }`}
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
            className={`mt-3 rounded-xl px-3 py-2 text-sm ${
              isError
                ? "bg-red-50 text-red-700"
                : "bg-emerald-50 text-emerald-800"
            }`}
            role={isError ? "alert" : "status"}
          >
            {message}
          </p>
        ) : null}
      </section>

      {loading ? (
        <section className="space-y-3">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-28 animate-pulse rounded-2xl bg-[#e9edf0]"
            />
          ))}
        </section>
      ) : groups.length ? (
        <section className="space-y-5">
          {groups.map((group) => (
            <article
              key={group.title}
              className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm"
            >
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf0f2] px-5 py-4">
                <div>
                  <p className="section-eyebrow">
                    {config.grouped ? "Category" : "Managed records"}
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-[#202930]">
                    {group.title}
                  </h2>
                </div>
                <span className="rounded-full bg-[#f0edff] px-3 py-1 text-xs font-bold text-[#654ae2]">
                  {group.records.length} record
                  {group.records.length === 1 ? "" : "s"}
                </span>
              </header>
              <div className="overflow-x-auto">
                <table className="data-table min-w-[820px]">
                  <thead>
                    <tr>
                      <th>Content</th>
                      {!config.grouped ? <th>Category</th> : null}
                      <th>Details</th>
                      <th>Status</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.records.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <p className="font-bold text-[#26313a]">
                            {item.title}
                          </p>
                          <code className="mt-1 inline-block rounded bg-[#f3f5f6] px-2 py-1 text-[11px] text-[#66727d]">
                            {item.slug}
                          </code>
                        </td>
                        {!config.grouped ? (
                          <td>{item.category.title}</td>
                        ) : null}
                        <td className="max-w-md text-sm text-[#66727d]">
                          <ItemSummary resource={resource} item={item} />
                        </td>
                        <td>
                          <span
                            className={`status-badge ${
                              item.status
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {item.status ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setPreview(item)}
                              className="icon-action"
                              aria-label={`Preview ${item.title}`}
                            >
                              <Eye className="size-4" />
                            </button>
                            {!trashed && permissions.edit ? (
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
                                onClick={() =>
                                  trashed
                                    ? void restore(item)
                                    : setPendingDelete(item)
                                }
                                className="icon-action"
                                aria-label={`${trashed ? "Restore" : "Delete"} ${item.title}`}
                              >
                                {trashed ? (
                                  <RotateCcw className="size-4" />
                                ) : (
                                  <Trash2 className="size-4 text-red-600" />
                                )}
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <div className="empty-panel">
          No {config.title.toLowerCase()} match the current filters.
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-2xl border border-[#dfe4e8] bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-xs text-[#7b8793]">
          {total} total · Page {page} of {lastPage}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => {
              clearFeedback();
              setPage((value) => value - 1);
            }}
            className="pagination-link disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={page >= lastPage || loading}
            onClick={() => {
              clearFeedback();
              setPage((value) => value + 1);
            }}
            className="pagination-link disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

      {dialogOpen ? (
        <CmsContentDialog
          resource={resource}
          config={config}
          editing={editing}
          form={form}
          setForm={setForm}
          categories={categories}
          years={years}
          saving={saving}
          message={message}
          isError={isError}
          onChooseMedia={(field, file) => void chooseMedia(field, file)}
          onClose={() => setDialogOpen(false)}
          onSubmit={save}
        />
      ) : null}

      {preview ? (
        <ContentPreview
          resource={resource}
          item={preview}
          onClose={() => setPreview(null)}
        />
      ) : null}

      {pendingDelete ? (
        <div
          className="fixed inset-0 z-[80] grid place-items-center bg-black/45 p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="cms-content-delete-title"
          aria-describedby="cms-content-delete-description"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">Confirm deletion</p>
            <h2
              id="cms-content-delete-title"
              className="mt-1 text-2xl font-bold"
            >
              Move {pendingDelete.title} to trash?
            </h2>
            <p
              id="cms-content-delete-description"
              className="mt-3 text-sm leading-6 text-[#66727d]"
            >
              This record will stop being active and remain recoverable from the
              trash filter.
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
                {saving ? "Deleting…" : "Move to trash"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ItemSummary({
  resource,
  item,
}: {
  resource: AdminCmsContentResource;
  item: AdminCmsContentItem;
}) {
  if (resource === "events") {
    const detail = item.details?.[0];
    return (
      <div>
        <p>{shortText(item.description)}</p>
        <p className="mt-1 text-xs font-semibold text-[#6d52f5]">
          {item.details?.length ?? 0} session
          {item.details?.length === 1 ? "" : "s"}
          {detail
            ? ` · ${detail.venue} · ${formatDate(detail.start_date)}`
            : ""}
        </p>
      </div>
    );
  }
  if (resource === "news") {
    return (
      <div>
        <p>{shortText(item.news_dtl)}</p>
        <div className="mt-1 flex flex-wrap gap-1">
          {item.on_headline ? (
            <span className="status-badge bg-amber-50 text-amber-700">
              Headline
            </span>
          ) : null}
          {item.is_external ? (
            <span className="status-badge bg-blue-50 text-blue-700">
              External
            </span>
          ) : null}
          {item.is_seo ? (
            <span className="status-badge bg-violet-50 text-violet-700">
              SEO ready
            </span>
          ) : null}
        </div>
      </div>
    );
  }
  if (resource === "portfolios") {
    return (
      <div>
        <p>{shortText(item.description)}</p>
        <p className="mt-1 text-xs font-semibold text-[#6d52f5]">
          {item.client_name} · {shortText(item.technologies, 60)}
        </p>
      </div>
    );
  }
  return (
    <div>
      <p>{item.embed_code ? "Embed source configured" : "No embed source"}</p>
      <p className="mt-1 text-xs font-semibold text-[#6d52f5]">
        {item.cover_photo ? "Cover attached" : "No cover attached"}
      </p>
    </div>
  );
}

function CmsContentDialog({
  resource,
  config,
  editing,
  form,
  setForm,
  categories,
  years,
  saving,
  message,
  isError,
  onChooseMedia,
  onClose,
  onSubmit,
}: {
  resource: AdminCmsContentResource;
  config: ResourceConfig;
  editing: AdminCmsContentItem | null;
  form: CmsContentForm;
  setForm: React.Dispatch<React.SetStateAction<CmsContentForm>>;
  categories: AdminCmsContentCategory[];
  years: Array<{ id: string; year: string }>;
  saving: boolean;
  message: string;
  isError: boolean;
  onChooseMedia: (field: MediaField, file: File | undefined) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
}) {
  const updateDetail = (index: number, patch: Partial<EventDetailForm>) => {
    setForm((current) => ({
      ...current,
      details: current.details.map((detail, detailIndex) =>
        detailIndex === index ? { ...detail, ...patch } : detail,
      ),
    }));
  };

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center bg-black/45 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cms-content-dialog-title"
    >
      <form
        onSubmit={onSubmit}
        className="max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="section-eyebrow">{config.eyebrow}</p>
            <h2
              id="cms-content-dialog-title"
              className="mt-1 text-2xl font-bold"
            >
              {editing
                ? `Edit ${config.singular.toLowerCase()}`
                : `Create ${config.singular.toLowerCase()}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="icon-action shrink-0"
            aria-label="Close dialog"
          >
            <X className="size-5" />
          </button>
        </div>

        <section className="mt-6 grid gap-4 md:grid-cols-2">
          <label className="text-sm font-semibold">
            Title
            <input
              autoFocus
              value={form.title}
              onChange={(event) => {
                const title = event.target.value;
                setForm((current) => {
                  const previousAutoSlug = slugify(current.title);
                  return {
                    ...current,
                    title,
                    ...(!editing &&
                    (!current.slug || current.slug === previousAutoSlug)
                      ? { slug: slugify(title) }
                      : {}),
                  };
                });
              }}
              className="filter-control mt-2"
              maxLength={220}
              placeholder={`${config.singular} title`}
            />
          </label>
          <label className="text-sm font-semibold">
            Slug
            <input
              value={form.slug}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  slug: slugify(event.target.value),
                }))
              }
              className="filter-control mt-2"
              maxLength={240}
              placeholder="lowercase-url-slug"
            />
          </label>
          <label className="text-sm font-semibold">
            Category
            <select
              value={form.category_id}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  category_id: event.target.value,
                }))
              }
              className="filter-control mt-2"
            >
              <option value="">Select category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.title}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-3 self-end rounded-xl border border-[#dfe4e8] p-3.5">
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
                Publish this record.
              </span>
            </span>
          </label>
        </section>

        {resource === "events" ? (
          <section className="mt-6 space-y-5 border-t border-[#edf0f2] pt-6">
            <MediaInput
              label="Event photo"
              value={form.photo}
              accept="image/jpeg,image/png,image/webp,image/gif"
              help="HTTP URL, application path, or image up to 2 MB."
              onChange={(photo) =>
                setForm((current) => ({ ...current, photo }))
              }
              onFile={(file) => onChooseMedia("photo", file)}
            />
            <label className="block text-sm font-semibold">
              Description
              <textarea
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                className="filter-control mt-2 min-h-28 resize-y"
                maxLength={20_000}
                placeholder="Describe the event and what visitors can expect."
              />
            </label>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold">Event sessions</h3>
                  <p className="text-xs text-[#7b8793]">
                    Maintain the source year, venue, start, end, and status
                    fields.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      details: [...current.details, emptyDetail()],
                    }))
                  }
                  className="pagination-link inline-flex items-center gap-1"
                >
                  <Plus className="size-4" /> Add session
                </button>
              </div>
              <div className="mt-3 space-y-3">
                {form.details.map((detail, index) => (
                  <article
                    key={index}
                    className="rounded-2xl border border-[#dfe4e8] bg-[#fafbfc] p-4"
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-xs font-semibold">
                        Year
                        <select
                          value={detail.year_id}
                          onChange={(event) =>
                            updateDetail(index, { year_id: event.target.value })
                          }
                          className="filter-control mt-1"
                        >
                          <option value="">Select year</option>
                          {years.map((year) => (
                            <option key={year.id} value={year.id}>
                              {year.year}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-xs font-semibold">
                        Venue
                        <input
                          value={detail.venue}
                          onChange={(event) =>
                            updateDetail(index, { venue: event.target.value })
                          }
                          className="filter-control mt-1"
                          maxLength={500}
                          placeholder="Venue and island"
                        />
                      </label>
                      <label className="text-xs font-semibold">
                        Starts
                        <input
                          type="datetime-local"
                          value={detail.start_date}
                          onChange={(event) =>
                            updateDetail(index, {
                              start_date: event.target.value,
                            })
                          }
                          className="filter-control mt-1"
                        />
                      </label>
                      <label className="text-xs font-semibold">
                        Ends
                        <input
                          type="datetime-local"
                          value={detail.end_date}
                          onChange={(event) =>
                            updateDetail(index, {
                              end_date: event.target.value,
                            })
                          }
                          className="filter-control mt-1"
                        />
                      </label>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <label className="flex items-center gap-2 text-xs font-semibold">
                        <input
                          type="checkbox"
                          checked={detail.status === 1}
                          onChange={(event) =>
                            updateDetail(index, {
                              status: event.target.checked ? 1 : 0,
                            })
                          }
                        />
                        Active session
                      </label>
                      <button
                        type="button"
                        disabled={form.details.length === 1}
                        onClick={() =>
                          setForm((current) => ({
                            ...current,
                            details: current.details.filter(
                              (_, detailIndex) => detailIndex !== index,
                            ),
                          }))
                        }
                        className="icon-action disabled:opacity-30"
                        aria-label={`Remove session ${index + 1}`}
                      >
                        <Trash2 className="size-4 text-red-600" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {resource === "news" ? (
          <section className="mt-6 space-y-5 border-t border-[#edf0f2] pt-6">
            <div className="grid gap-4 md:grid-cols-2">
              <MediaInput
                label="Article image"
                value={form.photo}
                accept="image/jpeg,image/png,image/webp,image/gif"
                help="Primary image, maximum 2 MB when uploaded."
                onChange={(photo) =>
                  setForm((current) => ({ ...current, photo }))
                }
                onFile={(file) => onChooseMedia("photo", file)}
              />
              <MediaInput
                label="Thumbnail image"
                value={form.thumbnail_image}
                accept="image/jpeg,image/png,image/webp,image/gif"
                help="Compact listing image, maximum 2 MB when uploaded."
                onChange={(thumbnail_image) =>
                  setForm((current) => ({ ...current, thumbnail_image }))
                }
                onFile={(file) => onChooseMedia("thumbnail_image", file)}
              />
            </div>
            <label className="block text-sm font-semibold">
              News details
              <textarea
                value={form.news_dtl}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    news_dtl: event.target.value,
                  }))
                }
                className="filter-control mt-2 min-h-40 resize-y"
                maxLength={50_000}
                placeholder="Write or paste the complete story."
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-3">
              <ToggleCard
                label="External story"
                help="Send readers to another site."
                checked={form.is_external === 1}
                onChange={(checked) =>
                  setForm((current) => ({
                    ...current,
                    is_external: checked ? 1 : 0,
                  }))
                }
              />
              <ToggleCard
                label="Headline"
                help="Feature in headline placements."
                checked={form.on_headline === 1}
                onChange={(checked) =>
                  setForm((current) => ({
                    ...current,
                    on_headline: checked ? 1 : 0,
                  }))
                }
              />
              <ToggleCard
                label="SEO metadata"
                help="Configure search and social cards."
                checked={form.is_seo === 1}
                onChange={(checked) =>
                  setForm((current) => ({
                    ...current,
                    is_seo: checked ? 1 : 0,
                  }))
                }
              />
            </div>
            {form.is_external === 1 ? (
              <label className="block text-sm font-semibold">
                External URL
                <input
                  type="url"
                  value={form.external_url}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      external_url: event.target.value,
                    }))
                  }
                  className="filter-control mt-2"
                  placeholder="https://example.com/story"
                />
              </label>
            ) : null}
            {form.is_seo === 1 ? (
              <details open className="rounded-2xl border border-[#dfe4e8] p-4">
                <summary className="cursor-pointer font-bold">
                  Search and social metadata
                </summary>
                <p className="mt-1 text-xs text-[#7b8793]">
                  All source SEO, Open Graph, X/Twitter, canonical, and
                  publisher fields are retained.
                </p>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {seoFields.map(({ field, label, placeholder }) => (
                    <label key={field} className="text-xs font-semibold">
                      {label}
                      <input
                        value={form[field]}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            [field]: event.target.value,
                          }))
                        }
                        className="filter-control mt-1"
                        placeholder={placeholder}
                      />
                    </label>
                  ))}
                </div>
              </details>
            ) : null}
          </section>
        ) : null}

        {resource === "portfolios" ? (
          <section className="mt-6 space-y-5 border-t border-[#edf0f2] pt-6">
            <MediaInput
              label="Portfolio image"
              value={form.photo}
              accept="image/jpeg,image/png,image/webp,image/gif"
              help="HTTP URL, application path, or image up to 2 MB."
              onChange={(photo) =>
                setForm((current) => ({ ...current, photo }))
              }
              onFile={(file) => onChooseMedia("photo", file)}
            />
            <label className="block text-sm font-semibold">
              Description
              <textarea
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                className="filter-control mt-2 min-h-28 resize-y"
                maxLength={20_000}
                placeholder="Describe the challenge, approach, and outcome."
              />
            </label>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-sm font-semibold">
                Client name
                <input
                  value={form.client_name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      client_name: event.target.value,
                    }))
                  }
                  className="filter-control mt-2"
                  maxLength={220}
                  placeholder="Client or organization"
                />
              </label>
              <label className="text-sm font-semibold">
                Project URL
                <input
                  type="url"
                  value={form.project_url}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      project_url: event.target.value,
                    }))
                  }
                  className="filter-control mt-2"
                  placeholder="https://example.com/project"
                />
              </label>
              <label className="text-sm font-semibold">
                Completion date
                <input
                  type="date"
                  value={form.completion_date}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      completion_date: event.target.value,
                    }))
                  }
                  className="filter-control mt-2"
                />
              </label>
              <label className="text-sm font-semibold">
                Technologies
                <input
                  value={form.technologies}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      technologies: event.target.value,
                    }))
                  }
                  className="filter-control mt-2"
                  maxLength={2000}
                  placeholder="Tools, services, and methods"
                />
              </label>
            </div>
          </section>
        ) : null}

        {resource === "tutorials" ? (
          <section className="mt-6 space-y-5 border-t border-[#edf0f2] pt-6">
            <MediaInput
              label="Cover image or PDF"
              value={form.cover_photo}
              accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
              help="HTTP URL, application path, or image/PDF up to 25 MB."
              onChange={(cover_photo) =>
                setForm((current) => ({ ...current, cover_photo }))
              }
              onFile={(file) => onChooseMedia("cover_photo", file)}
            />
            <label className="block text-sm font-semibold">
              Embed code or media source
              <textarea
                value={form.embed_code}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    embed_code: event.target.value,
                  }))
                }
                className="filter-control mt-2 min-h-28 resize-y font-mono text-xs"
                maxLength={20_000}
                placeholder="https://… /video/tutorial.mp4 or provider embed code"
              />
              <span className="mt-1 block text-xs font-normal text-[#7b8793]">
                Embed text is stored and previewed safely; arbitrary HTML is
                never executed in the admin UI.
              </span>
            </label>
          </section>
        ) : null}

        {message ? (
          <p
            className={`mt-5 rounded-xl px-3 py-2 text-sm ${
              isError
                ? "bg-red-50 text-red-700"
                : "bg-emerald-50 text-emerald-800"
            }`}
            role={isError ? "alert" : "status"}
          >
            {message}
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-[#edf0f2] pt-5">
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
            className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            {saving
              ? "Saving…"
              : editing
                ? "Save changes"
                : `Create ${config.singular.toLowerCase()}`}
          </button>
        </div>
      </form>
    </div>
  );
}

function MediaInput({
  label,
  value,
  accept,
  help,
  onChange,
  onFile,
}: {
  label: string;
  value: string;
  accept: string;
  help: string;
  onChange: (value: string) => void;
  onFile: (file: File | undefined) => void;
}) {
  return (
    <div className="rounded-2xl border border-[#dfe4e8] p-4">
      <label className="text-sm font-semibold">
        {label}
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="filter-control mt-2"
          placeholder="/images/example.png or https://…"
        />
      </label>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-[#7b8793]">{help}</span>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#dfe4e8] px-3 py-2 text-xs font-bold hover:border-[#7b61ff]">
          <ImagePlus className="size-4" /> Choose file
          <input
            type="file"
            accept={accept}
            className="sr-only"
            onChange={(event) => onFile(event.target.files?.[0])}
          />
        </label>
      </div>
    </div>
  );
}

function ToggleCard({
  label,
  help,
  checked,
  onChange,
}: {
  label: string;
  help: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-3 rounded-xl border border-[#dfe4e8] p-3.5">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-4"
      />
      <span>
        <b className="block text-sm">{label}</b>
        <span className="text-xs leading-5 text-[#7b8793]">{help}</span>
      </span>
    </label>
  );
}

function ContentPreview({
  resource,
  item,
  onClose,
}: {
  resource: AdminCmsContentResource;
  item: AdminCmsContentItem;
  onClose: () => void;
}) {
  const media = item.photo ?? item.cover_photo ?? item.thumbnail_image;
  const isImage = Boolean(media && !media.startsWith("data:application/pdf"));
  return (
    <div
      className="fixed inset-0 z-[75] grid place-items-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cms-content-preview-title"
    >
      <article className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="section-eyebrow">{item.category.title}</p>
            <h2
              id="cms-content-preview-title"
              className="mt-1 text-2xl font-bold"
            >
              {item.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="icon-action"
            aria-label="Close preview"
          >
            <X className="size-5" />
          </button>
        </header>
        {isImage ? (
          <div
            className="mt-5 h-56 rounded-2xl bg-[#eef1f3] bg-cover bg-center"
            style={{
              backgroundImage: `url(${JSON.stringify(media).slice(1, -1)})`,
            }}
            role="img"
            aria-label={`${item.title} media preview`}
          />
        ) : null}
        <div className="mt-5 space-y-4 text-sm leading-7 text-[#5f6c76]">
          {resource === "events" ? (
            <>
              <p>{item.description}</p>
              {item.details?.map((detail) => (
                <div
                  key={detail.id}
                  className="rounded-xl border border-[#dfe4e8] p-4"
                >
                  <p className="font-bold text-[#26313a]">{detail.venue}</p>
                  <p>
                    {detail.year.year} · {formatDate(detail.start_date)} –{" "}
                    {formatDate(detail.end_date)}
                  </p>
                </div>
              ))}
            </>
          ) : null}
          {resource === "news" ? (
            <>
              <p className="whitespace-pre-wrap">{item.news_dtl}</p>
              {item.external_url ? (
                <a
                  href={item.external_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 font-bold text-[#6d52f5]"
                >
                  Open external story <ExternalLink className="size-4" />
                </a>
              ) : null}
            </>
          ) : null}
          {resource === "portfolios" ? (
            <>
              <p>{item.description}</p>
              <dl className="grid gap-3 rounded-xl bg-[#f7f8fa] p-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-bold uppercase">Client</dt>
                  <dd>{item.client_name}</dd>
                </div>
                <div>
                  <dt className="text-xs font-bold uppercase">Completed</dt>
                  <dd>
                    {item.completion_date
                      ? formatDate(item.completion_date)
                      : "—"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-bold uppercase">Technologies</dt>
                  <dd>{item.technologies}</dd>
                </div>
              </dl>
              {item.project_url ? (
                <a
                  href={item.project_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 font-bold text-[#6d52f5]"
                >
                  Open project <ExternalLink className="size-4" />
                </a>
              ) : null}
            </>
          ) : null}
          {resource === "tutorials" ? (
            <>
              <p>
                {item.cover_photo?.startsWith("data:application/pdf")
                  ? "PDF cover attached."
                  : item.cover_photo
                    ? "Image cover attached."
                    : "No cover attached."}
              </p>
              {item.embed_code ? (
                mediaPattern.test(item.embed_code) ? (
                  <a
                    href={item.embed_code}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 font-bold text-[#6d52f5]"
                  >
                    Open tutorial media <ExternalLink className="size-4" />
                  </a>
                ) : (
                  <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl bg-[#202930] p-4 text-xs text-white">
                    {item.embed_code}
                  </pre>
                )
              ) : null}
            </>
          ) : null}
        </div>
      </article>
    </div>
  );
}
