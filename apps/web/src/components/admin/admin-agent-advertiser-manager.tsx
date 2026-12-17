"use client";

import {
  Activity,
  BadgeCheck,
  BriefcaseBusiness,
  CalendarDays,
  Crown,
  Eye,
  EyeOff,
  Mail,
  Megaphone,
  Pencil,
  Phone,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { AdminPageHeader } from "./admin-page-header";
import type {
  AdminPanelUserDuplicateResponse,
  AdminPanelUserItem,
  AdminPanelUserListResponse,
  AdminPanelUserResponse,
  AdminSimpleCmsItem,
  AdminSimpleCmsListResponse,
} from "@/types/admin";

type PanelRole = "agent" | "advertisers";

type PanelUserForm = {
  first_name: string;
  last_name: string;
  email: string;
  ccode: string;
  mobile: string;
  user_type: PanelRole;
  profession_id: string;
  occupation: string;
  password: string;
  password_confirmation: string;
};

const tabs: Array<{
  key: "agent" | "advertiser";
  label: string;
  typeId: "5" | "4";
  formRole: PanelRole;
}> = [
  { key: "agent", label: "Agent", typeId: "5", formRole: "agent" },
  {
    key: "advertiser",
    label: "Advertiser",
    typeId: "4",
    formRole: "advertisers",
  },
];

const countryCodes = [
  { code: "+1", label: "US / CA (+1)" },
  { code: "+880", label: "Bangladesh (+880)" },
  { code: "+44", label: "United Kingdom (+44)" },
  { code: "+61", label: "Australia (+61)" },
  { code: "+91", label: "India (+91)" },
  { code: "+971", label: "UAE (+971)" },
];

const roleLabel = (role: PanelRole) =>
  role === "advertisers" ? "Advertiser" : "Agent";

const blankForm = (role: PanelRole): PanelUserForm => ({
  first_name: "",
  last_name: "",
  email: "",
  ccode: "+1",
  mobile: "",
  user_type: role,
  profession_id: "",
  occupation: "",
  password: "",
  password_confirmation: "",
});

const formFromUser = (
  editing: AdminPanelUserItem | null,
  defaultRole: PanelRole,
): PanelUserForm =>
  editing
    ? {
        first_name: editing.user_info.first_name,
        last_name: editing.user_info.last_name,
        email: editing.email,
        ccode: editing.ccode ?? "+1",
        mobile: editing.mobile ?? "",
        user_type: defaultRole,
        profession_id: "",
        occupation: editing.user_info.occupation ?? "",
        password: "",
        password_confirmation: "",
      }
    : blankForm(defaultRole);

const messageFrom = async (response: Response, fallback: string) => {
  const payload = (await response.json().catch(() => ({}))) as {
    message?: string | string[];
  };
  if (Array.isArray(payload.message)) return payload.message.join(" ");
  return payload.message ?? fallback;
};

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

export function AdminAgentAdvertiserManager() {
  const [activeTab, setActiveTab] = useState(tabs[0]);
  const [items, setItems] = useState<AdminPanelUserItem[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<AdminPanelUserItem | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<AdminPanelUserItem | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    setMessage("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        length: "9",
      });
      if (search) params.set("search", search);
      const response = await fetch(
        `/api/backend/admin/panel-users/${activeTab.typeId}?${params}`,
      );
      const payload = (await response.json()) as AdminPanelUserListResponse & {
        message?: string;
      };
      if (!response.ok) {
        throw new Error(
          payload.message ?? "Panel accounts could not be loaded.",
        );
      }
      setItems(payload.data.data);
      setLastPage(payload.data.meta.last_page);
      setTotal(payload.data.meta.total);
    } catch (error) {
      setItems([]);
      setTotal(0);
      setLastPage(1);
      setMessage(
        error instanceof Error
          ? error.message
          : "Panel accounts could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [activeTab.typeId, page, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const summary = useMemo(
    () => ({
      verified: items.filter((item) => item.is_verify).length,
      active: items.filter((item) => item.status).length,
      subscribed: items.filter((item) => item.subscription_status).length,
    }),
    [items],
  );

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  };

  const selectTab = (tab: (typeof tabs)[number]) => {
    if (tab.key === activeTab.key) return;
    setActiveTab(tab);
    setSearchDraft("");
    setSearch("");
    setPage(1);
  };

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (item: AdminPanelUserItem) => {
    setEditing(item);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
  };

  const saved = async (text: string) => {
    closeModal();
    await load();
    setMessage(text);
  };

  const remove = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const response = await fetch(
        `/api/backend/admin/panel-users/${pendingDelete.id}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        throw new Error(
          await messageFrom(response, "The account could not be deleted."),
        );
      }
      const name = pendingDelete.name;
      setPendingDelete(null);
      await load();
      setMessage(`${name} was removed from platform access.`);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "The account could not be deleted.",
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1380px] space-y-6">
      <AdminPageHeader
        eyebrow="User management"
        title="Agent & Advertiser"
        description="Manage role-aware Agent and Advertiser accounts through the source registration, duplicate-check, editing, and subscription workflow."
        icon={BadgeCheck}
        action={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white"
          >
            <UserPlus className="size-4" /> Register Agent/Advertiser
          </button>
        }
      />

      <div
        role="tablist"
        aria-label="Panel account type"
        className="flex w-full gap-1 rounded-xl bg-[#eef0f3] p-1 sm:w-fit"
      >
        {tabs.map((tab) => {
          const Icon = tab.key === "agent" ? UserRound : Megaphone;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab.key === tab.key}
              onClick={() => selectTab(tab)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-5 py-2 text-sm font-bold transition sm:flex-none ${
                activeTab.key === tab.key
                  ? "bg-white text-[#654ae2] shadow-sm"
                  : "text-[#66737e]"
              }`}
            >
              <Icon className="size-4" /> {tab.label}
            </button>
          );
        })}
      </div>

      <section
        aria-label="Account summary"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <SummaryCard
          icon={Users}
          label="Total"
          value={total}
          loading={loading}
          tone="violet"
        />
        <SummaryCard
          icon={ShieldCheck}
          label="Verified on page"
          value={summary.verified}
          loading={loading}
          tone="green"
        />
        <SummaryCard
          icon={Activity}
          label="Active on page"
          value={summary.active}
          loading={loading}
          tone="emerald"
        />
        <SummaryCard
          icon={Crown}
          label="Subscribed on page"
          value={summary.subscribed}
          loading={loading}
          tone="purple"
        />
      </section>

      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <form
          onSubmit={submitSearch}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <label className="relative flex-1">
            <span className="sr-only">Search panel accounts</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="Search by name, email, phone, or profession…"
            />
          </label>
          <button
            type="submit"
            className="rounded-xl bg-[#1d1f23] px-6 py-2.5 text-sm font-bold text-white"
          >
            Search
          </button>
          {search ? (
            <button
              type="button"
              onClick={() => {
                setSearchDraft("");
                setSearch("");
                setPage(1);
              }}
              className="pagination-link"
            >
              Clear
            </button>
          ) : null}
        </form>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <p className="text-[#72808c]">
            {total} {activeTab.label.toLowerCase()}
            {total === 1 ? "" : "s"}
          </p>
          {message ? (
            <p role="status" className="font-semibold text-[#5f52bd]">
              {message}
            </p>
          ) : null}
        </div>
      </section>

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="h-[390px] animate-pulse rounded-2xl border border-[#edf0f2] bg-white"
            />
          ))}
        </div>
      ) : items.length ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <PanelUserCard
              key={item.id}
              item={item}
              onEdit={() => openEdit(item)}
              onDelete={() => setPendingDelete(item)}
            />
          ))}
        </div>
      ) : (
        <div className="empty-panel py-16">
          <Users className="mx-auto mb-3 size-9 text-[#8d7eed]" />
          <p className="font-bold text-[#303941]">
            No {activeTab.label.toLowerCase()}s found
          </p>
          <p className="mt-1 text-sm">
            Adjust the search or register a new account.
          </p>
        </div>
      )}

      <div className="flex items-center justify-between rounded-2xl border border-[#e4e8eb] bg-white px-5 py-4">
        <span className="text-xs text-[#7b8793]">
          Page {page} of {lastPage}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((value) => value - 1)}
            className="pagination-link disabled:opacity-40"
          >
            Previous
          </button>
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

      {modalOpen ? (
        <PanelUserEditor
          key={editing?.id ?? `new-${activeTab.key}`}
          defaultRole={activeTab.formRole}
          editing={editing}
          onEditExisting={setEditing}
          onClose={closeModal}
          onSaved={saved}
        />
      ) : null}

      {pendingDelete ? (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-panel-user-title"
            className="w-full rounded-t-3xl bg-white p-6 shadow-2xl sm:max-w-md sm:rounded-2xl"
          >
            <p className="section-eyebrow">Confirm account deletion</p>
            <h2
              id="delete-panel-user-title"
              className="mt-1 text-2xl font-bold text-[#252d35]"
            >
              Delete {pendingDelete.name}?
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#65727e]">
              This removes the account from both Agent and Advertiser lists and
              revokes reviewer access.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="pagination-link"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void remove()}
                className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {deleting ? "Deleting…" : "Delete account"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  loading,
  tone,
}: {
  icon: typeof Users;
  label: string;
  value: number;
  loading: boolean;
  tone: "violet" | "green" | "emerald" | "purple";
}) {
  const tones = {
    violet: "bg-violet-50 text-violet-700",
    green: "bg-green-50 text-green-700",
    emerald: "bg-emerald-50 text-emerald-700",
    purple: "bg-purple-50 text-purple-700",
  };
  return (
    <article className="flex items-center gap-3 rounded-2xl border border-[#e8ecef] bg-white p-4 shadow-sm">
      <span
        className={`grid size-10 shrink-0 place-items-center rounded-xl ${tones[tone]}`}
      >
        <Icon className="size-5" />
      </span>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider text-[#7b8793]">
          {label}
        </p>
        <p className="mt-0.5 text-xl font-bold text-[#252d35]">
          {loading ? "—" : value}
        </p>
      </div>
    </article>
  );
}

function PanelUserCard({
  item,
  onEdit,
  onDelete,
}: {
  item: AdminPanelUserItem;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const phone = [item.ccode, item.mobile].filter(Boolean).join(" ");
  return (
    <article className="group overflow-hidden rounded-2xl border border-[#e6eaed] bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
      <div className="relative grid h-48 place-items-center overflow-hidden bg-[#f1f2f5]">
        {item.profile_pic ? (
          // Source avatars may be local or remote and do not share one image host.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.profile_pic}
            alt={item.name}
            className="size-full object-cover"
          />
        ) : (
          <UserRound className="size-16 text-[#c8cdd2]" />
        )}
        {item.subscription_status ? (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#18222c]/90 px-2.5 py-1 text-[11px] font-bold text-white">
            <BadgeCheck className="size-3" /> Premium
          </span>
        ) : null}
        <div className="absolute bottom-3 right-3 flex gap-2 sm:opacity-0 sm:transition sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
          <button
            type="button"
            onClick={onEdit}
            className="grid size-9 place-items-center rounded-lg bg-white text-[#654ae2] shadow"
            aria-label={`Edit ${item.name}`}
          >
            <Pencil className="size-4" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="grid size-9 place-items-center rounded-lg bg-white text-red-600 shadow"
            aria-label={`Delete ${item.name}`}
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>
      <div className="p-5">
        <h2 className="truncate text-base font-bold text-[#252d35]">
          {item.name}
        </h2>
        <p className="mt-0.5 truncate text-xs text-[#8a96a0]">ID #{item.id}</p>
        <div className="mt-3 flex flex-wrap gap-1">
          {item.user_type.map((type) => (
            <span
              key={type.id}
              className="status-badge bg-[#f0edff] text-[#654ae2]"
            >
              {type.name
                .toLowerCase()
                .replace(/^./, (letter) => letter.toUpperCase())}
            </span>
          ))}
        </div>
        <div className="mt-4 space-y-2 text-xs text-[#5f6d78]">
          <p className="flex min-w-0 items-center gap-2">
            <Mail className="size-4 shrink-0 text-[#9aa4ad]" />
            <span className="truncate">{item.email}</span>
          </p>
          {phone ? (
            <p className="flex items-center gap-2">
              <Phone className="size-4 shrink-0 text-[#9aa4ad]" />
              {phone}
            </p>
          ) : null}
          {item.user_info.occupation ? (
            <p className="flex min-w-0 items-center gap-2">
              <BriefcaseBusiness className="size-4 shrink-0 text-[#9aa4ad]" />
              <span className="truncate">{item.user_info.occupation}</span>
            </p>
          ) : null}
          <p className="flex items-center gap-2">
            <CalendarDays className="size-4 shrink-0 text-[#9aa4ad]" />
            Joined {formatDate(item.created_at)}
          </p>
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#f0f2f4] pt-3">
          <span
            className={`status-badge ${item.status ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
          >
            {item.status ? "Active" : "Inactive"}
          </span>
          <span
            className={`status-badge ${item.is_verify ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-600"}`}
          >
            {item.is_verify ? "Verified" : "Unverified"}
          </span>
          {item.active_subscription?.package.title ? (
            <span className="status-badge bg-purple-50 text-purple-700">
              {item.active_subscription.package.title}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function PanelUserEditor({
  defaultRole,
  editing,
  onEditExisting,
  onClose,
  onSaved,
}: {
  defaultRole: PanelRole;
  editing: AdminPanelUserItem | null;
  onEditExisting: (item: AdminPanelUserItem) => void;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const [form, setForm] = useState<PanelUserForm>(() =>
    formFromUser(editing, defaultRole),
  );
  const [professions, setProfessions] = useState<AdminSimpleCmsItem[]>([]);
  const [loadingProfessions, setLoadingProfessions] = useState(true);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const [duplicate, setDuplicate] =
    useState<AdminPanelUserDuplicateResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  useEffect(() => {
    let active = true;
    const loadProfessions = async () => {
      setLoadingProfessions(true);
      try {
        const response = await fetch(
          "/api/backend/admin/professions/list?page=1&length=100&status=1",
        );
        const payload = (await response.json()) as AdminSimpleCmsListResponse;
        if (response.ok && active) {
          setProfessions(payload.data.data);
          const currentProfession = editing?.user_info.occupation
            ?.trim()
            .toLowerCase();
          const match = currentProfession
            ? payload.data.data.find(
                (profession) =>
                  profession.name?.trim().toLowerCase() === currentProfession,
              )
            : undefined;
          if (match) {
            setForm((current) => ({
              ...current,
              profession_id: match.id,
              occupation: "",
            }));
          }
        }
      } finally {
        if (active) setLoadingProfessions(false);
      }
    };
    void loadProfessions();
    return () => {
      active = false;
    };
  }, [editing]);

  const setField = <K extends keyof PanelUserForm>(
    key: K,
    value: PanelUserForm[K],
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
    if (key === "email") setDuplicate(null);
  };

  const checkDuplicate = useCallback(
    async (role: PanelRole = form.user_type, email: string = form.email) => {
      if (editing || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
      setCheckingDuplicate(true);
      try {
        const response = await fetch(
          "/api/backend/admin/panel-users/check-duplicate",
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              email: email.trim(),
              user_type: role === "advertisers" ? "4" : "5",
            }),
          },
        );
        const payload =
          (await response.json()) as AdminPanelUserDuplicateResponse;
        if (response.ok) setDuplicate(payload);
      } finally {
        setCheckingDuplicate(false);
      }
    },
    [editing, form.email, form.user_type],
  );

  const duplicateUser = duplicate?.data.user ?? null;
  const blocked = Boolean(
    duplicateUser &&
    (duplicate?.data.has_requested_user_type || !duplicate?.data.can_create),
  );
  const addRole = Boolean(duplicateUser && !blocked);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (blocked) return;
    setError("");
    if (!form.email.trim()) return setError("Email is required.");
    if (!addRole) {
      if (!form.first_name.trim() || !form.last_name.trim()) {
        return setError("First name and last name are required.");
      }
      if (!/^\+[1-9][0-9]{0,3}$/.test(form.ccode)) {
        return setError("Select a valid country code.");
      }
      if (!/^[0-9]{6,18}$/.test(form.mobile)) {
        return setError("Enter a valid mobile number using digits only.");
      }
      if (!editing && !form.password) return setError("Password is required.");
      if (form.password && form.password !== form.password_confirmation) {
        return setError("Passwords do not match.");
      }
    }

    setSaving(true);
    try {
      const response = await fetch(
        editing
          ? `/api/backend/admin/panel-users/${editing.id}`
          : "/api/backend/admin/panel-users",
        {
          method: editing ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(
            addRole
              ? { email: form.email.trim(), user_type: form.user_type }
              : {
                  ...form,
                  first_name: form.first_name.trim(),
                  last_name: form.last_name.trim(),
                  email: form.email.trim(),
                  mobile: form.mobile.trim(),
                  profession_id: form.profession_id || undefined,
                  occupation: form.profession_id
                    ? undefined
                    : form.occupation.trim() || undefined,
                  password: form.password || undefined,
                  password_confirmation:
                    form.password_confirmation || undefined,
                },
          ),
        },
      );
      if (!response.ok) {
        throw new Error(
          await messageFrom(response, "The panel account could not be saved."),
        );
      }
      const payload = (await response.json()) as AdminPanelUserResponse;
      await onSaved(
        editing
          ? `${payload.data.name} was updated.`
          : addRole
            ? `${roleLabel(form.user_type)} access was added to ${payload.data.name}.`
            : `${payload.data.name} was registered.`,
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The panel account could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 sm:items-center sm:p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="panel-user-editor-title"
        className="max-h-[94vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:max-w-2xl sm:rounded-3xl"
      >
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#edf0f2] bg-white px-5 py-5 sm:px-7">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#7b61ff] text-white">
              <UserPlus className="size-5" />
            </span>
            <div>
              <p className="section-eyebrow">Platform account</p>
              <h2
                id="panel-user-editor-title"
                className="text-xl font-bold text-[#252d35]"
              >
                {editing ? "Edit" : "Register"} Agent / Advertiser
              </h2>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-[#dfe4e8] p-2"
            aria-label="Close panel account editor"
          >
            <X className="size-5" />
          </button>
        </header>

        <form onSubmit={submit} className="space-y-5 px-5 py-6 sm:px-7">
          <Field label="Email" required>
            <input
              type="email"
              value={form.email}
              disabled={Boolean(editing)}
              onChange={(event) => setField("email", event.target.value)}
              onBlur={() => void checkDuplicate()}
              className="filter-control disabled:bg-[#f5f6f7]"
              placeholder="john@example.com"
            />
            {checkingDuplicate ? (
              <p className="mt-1 text-xs text-[#7b8793]">Checking email…</p>
            ) : null}
          </Field>

          {addRole && duplicateUser ? (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
              <p className="font-bold">Existing account found</p>
              <p className="mt-1">
                {duplicate?.message} No password or duplicate personal
                information is required.
              </p>
              <p className="mt-2 text-xs font-semibold">
                {duplicateUser.name} · {duplicateUser.email}
              </p>
            </div>
          ) : null}

          {blocked && duplicateUser ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <p className="flex items-center gap-2 font-bold">
                <ShieldAlert className="size-4" /> Account already assigned
              </p>
              <p className="mt-1">{duplicate?.message}</p>
              <button
                type="button"
                onClick={() => onEditExisting(duplicateUser)}
                className="mt-3 font-bold underline"
              >
                Edit existing account
              </button>
            </div>
          ) : null}

          {!addRole && !blocked ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="First name" required>
                  <input
                    value={form.first_name}
                    onChange={(event) =>
                      setField("first_name", event.target.value)
                    }
                    className="filter-control"
                    placeholder="John"
                  />
                </Field>
                <Field label="Last name" required>
                  <input
                    value={form.last_name}
                    onChange={(event) =>
                      setField("last_name", event.target.value)
                    }
                    className="filter-control"
                    placeholder="Smith"
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
                <Field label="Country code" required>
                  <select
                    value={form.ccode}
                    onChange={(event) => setField("ccode", event.target.value)}
                    className="filter-control"
                  >
                    {countryCodes.map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Mobile" required>
                  <input
                    type="tel"
                    value={form.mobile}
                    onChange={(event) =>
                      setField("mobile", event.target.value.replace(/\D/g, ""))
                    }
                    className="filter-control"
                    placeholder="8085551234"
                  />
                </Field>
              </div>
            </>
          ) : null}

          <Field label="User type" required>
            <select
              value={form.user_type}
              onChange={(event) => {
                const nextRole = event.target.value as PanelRole;
                setDuplicate(null);
                setField("user_type", nextRole);
                if (!editing && form.email)
                  void checkDuplicate(nextRole, form.email);
              }}
              className="filter-control"
            >
              <option value="agent">Agent</option>
              <option value="advertisers">Advertiser</option>
            </select>
          </Field>

          {!addRole && !blocked ? (
            <>
              <Field label="Profession">
                <select
                  value={form.profession_id}
                  disabled={loadingProfessions}
                  onChange={(event) =>
                    setField("profession_id", event.target.value)
                  }
                  className="filter-control"
                >
                  <option value="">
                    {loadingProfessions
                      ? "Loading professions…"
                      : "Select profession"}
                  </option>
                  {professions.map((profession) => (
                    <option key={profession.id} value={profession.id}>
                      {profession.name}
                    </option>
                  ))}
                </select>
              </Field>
              {!form.profession_id ? (
                <Field label="Occupation">
                  <input
                    value={form.occupation}
                    onChange={(event) =>
                      setField("occupation", event.target.value)
                    }
                    className="filter-control"
                    placeholder="e.g. Property consultant"
                  />
                </Field>
              ) : null}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label={editing ? "Password (optional)" : "Password"}
                  required={!editing}
                >
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={form.password}
                      onChange={(event) =>
                        setField("password", event.target.value)
                      }
                      className="filter-control pr-10"
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      className="absolute inset-y-0 right-0 grid w-10 place-items-center text-[#7b8793]"
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </Field>
                <Field label="Confirm password" required={!editing}>
                  <div className="relative">
                    <input
                      type={showConfirmation ? "text" : "password"}
                      value={form.password_confirmation}
                      onChange={(event) =>
                        setField("password_confirmation", event.target.value)
                      }
                      className="filter-control pr-10"
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmation((value) => !value)}
                      className="absolute inset-y-0 right-0 grid w-10 place-items-center text-[#7b8793]"
                      aria-label={
                        showConfirmation
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                    >
                      {showConfirmation ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </Field>
              </div>
            </>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
            >
              {error}
            </p>
          ) : null}
          <footer className="flex flex-col-reverse gap-2 border-t border-[#edf0f2] pt-5 sm:flex-row sm:justify-end">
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
              disabled={saving || blocked}
              className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              {saving
                ? "Saving…"
                : editing
                  ? "Save changes"
                  : addRole
                    ? `Add ${roleLabel(form.user_type)} role`
                    : "Register"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function Field({
  label,
  required = false,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold text-[#596672]">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </span>
      {children}
    </label>
  );
}
