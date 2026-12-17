"use client";

import Link from "next/link";
import {
  Activity,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type {
  AdminCountry,
  AdminPermissions,
  AdminReferenceDataListResponse,
  AdminRole,
  AdminRoleListResponse,
  AdminSimpleCmsItem,
  AdminSimpleCmsListResponse,
  AdminUserItem,
  AdminUserListResponse,
  AdminUserResponse,
  AdminUsersSummaryResponse,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

type UserFilter = "all" | "active" | "inactive" | "trashed";
type FormTab = "account" | "personal" | "address";

interface UserForm {
  photo: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  email: string;
  ccode: string;
  mobile: string;
  password: string;
  password_confirmation: string;
  dob: string;
  role_id: string;
  user_types: string[];
  is_verify: boolean;
  status: boolean;
  religion_id: string;
  gender: string;
  occupation: string;
  nationality_id: string;
  vulnerability_info: string;
  pre_country: string;
  pre_srteet_address: string;
  pre_city: string;
  pre_provience: string;
  pre_zip: string;
  same_as_present_address: boolean;
  per_country: string;
  per_srteet_address: string;
  per_city: string;
  per_provience: string;
  per_zip: string;
}

const workspaceOptions = [
  ["KAMAINA", "Kama‘aina"],
  ["MILITARY", "Military"],
  ["INVESTOR", "Investor"],
  ["AGENT", "Agent"],
  ["ADVERTISER", "Advertiser"],
  ["CMS_MANAGER", "CMS manager"],
] as const;

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const emptySummary = {
  total_users: 0,
  total_verified_users: 0,
  total_active_users: 0,
  total_users_with_user_types: 0,
};

const newForm = (): UserForm => ({
  photo: "",
  first_name: "",
  middle_name: "",
  last_name: "",
  email: "",
  ccode: "+880",
  mobile: "",
  password: "",
  password_confirmation: "",
  dob: "",
  role_id: "",
  user_types: [],
  is_verify: false,
  status: true,
  religion_id: "",
  gender: "",
  occupation: "",
  nationality_id: "",
  vulnerability_info: "",
  pre_country: "",
  pre_srteet_address: "",
  pre_city: "",
  pre_provience: "",
  pre_zip: "",
  same_as_present_address: false,
  per_country: "",
  per_srteet_address: "",
  per_city: "",
  per_provience: "",
  per_zip: "",
});

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  if (Array.isArray(payload.message)) return payload.message.join(" ");
  return payload.message ?? fallback;
};

const initials = (item: AdminUserItem) =>
  `${item.first_name.charAt(0)}${item.last_name.charAt(0)}`.toUpperCase();

const workspaceLabel = (value: string) =>
  value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

const toForm = (item: AdminUserItem): UserForm => ({
  photo: item.photo ?? "",
  first_name: item.first_name,
  middle_name: item.middle_name ?? "",
  last_name: item.last_name,
  email: item.email,
  ccode: item.ccode || "+880",
  mobile: item.mobile ?? "",
  password: "",
  password_confirmation: "",
  dob: item.user_info.dob?.slice(0, 10) ?? "",
  role_id: item.user_role?.id ?? "",
  user_types: item.user_type.map(({ slug }) => slug.toUpperCase()),
  is_verify: item.is_verify,
  status: item.status === 1,
  religion_id: item.user_info.religion_id ?? "",
  gender: item.user_info.gender ?? "",
  occupation: item.user_info.occupation ?? "",
  nationality_id: item.user_info.nationality_id ?? "",
  vulnerability_info: item.user_info.vulnerability_info ?? "",
  pre_country: item.user_info.pre_country ?? "",
  pre_srteet_address: item.user_info.pre_srteet_address ?? "",
  pre_city: item.user_info.pre_city ?? "",
  pre_provience: item.user_info.pre_provience ?? "",
  pre_zip: item.user_info.pre_zip ?? "",
  same_as_present_address: item.user_info.same_as_present_address,
  per_country: item.user_info.per_country ?? "",
  per_srteet_address: item.user_info.per_srteet_address ?? "",
  per_city: item.user_info.per_city ?? "",
  per_provience: item.user_info.per_provience ?? "",
  per_zip: item.user_info.per_zip ?? "",
});

export function AdminUsersManager() {
  const [items, setItems] = useState<AdminUserItem[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [summary, setSummary] = useState(emptySummary);
  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [genders, setGenders] = useState<AdminSimpleCmsItem[]>([]);
  const [religions, setReligions] = useState<AdminSimpleCmsItem[]>([]);
  const [countries, setCountries] = useState<AdminCountry[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<UserFilter>("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formTab, setFormTab] = useState<FormTab>("account");
  const [editing, setEditing] = useState<AdminUserItem | null>(null);
  const [form, setForm] = useState<UserForm>(newForm);
  const [pendingDelete, setPendingDelete] = useState<AdminUserItem | null>(
    null,
  );

  const clearFeedback = () => {
    setMessage("");
    setIsError(false);
  };

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const [usersResponse, summaryResponse] = await Promise.all([
        fetch("/api/backend/admin/users/all", {
          method: "POST",
          headers: { "content-type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({
            paginate: true,
            page,
            length: 8,
            search,
            status: filter === "active" ? 1 : filter === "inactive" ? 0 : "",
            trashed: filter === "trashed" ? "only" : "",
          }),
        }),
        fetch("/api/backend/admin/users-summery", { cache: "no-store" }),
      ]);
      const usersPayload = (await usersResponse.json()) as
        AdminUserListResponse | { message?: string };
      const summaryPayload =
        (await summaryResponse.json()) as AdminUsersSummaryResponse;
      if (!usersResponse.ok || !("data" in usersPayload)) {
        throw new Error(
          "message" in usersPayload && usersPayload.message
            ? usersPayload.message
            : "Users could not be loaded.",
        );
      }
      if (!summaryResponse.ok) {
        throw new Error("User summary could not be loaded.");
      }
      setItems(usersPayload.data.data);
      setPermissions(usersPayload.data.permissions);
      setLastPage(usersPayload.data.meta.last_page);
      setTotal(usersPayload.data.meta.total);
      setSummary(summaryPayload.data);
    } catch (error) {
      setItems([]);
      setPermissions(noPermissions);
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Users could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [filter, page, search]);

  const loadReferences = useCallback(async () => {
    try {
      const requestBody = JSON.stringify({
        paginate: true,
        page: 1,
        length: 100,
        status: 1,
      });
      const [roleResponse, genderResponse, religionResponse, countryResponse] =
        await Promise.all([
          fetch("/api/backend/admin/roles/all", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: requestBody,
          }),
          fetch("/api/backend/admin/genders/all", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: requestBody,
          }),
          fetch("/api/backend/admin/religions/all", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: requestBody,
          }),
          fetch("/api/backend/admin/countries/all", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: requestBody,
          }),
        ]);
      if (
        !roleResponse.ok ||
        !genderResponse.ok ||
        !religionResponse.ok ||
        !countryResponse.ok
      ) {
        throw new Error("User form reference data could not be loaded.");
      }
      const rolePayload = (await roleResponse.json()) as AdminRoleListResponse;
      const genderPayload =
        (await genderResponse.json()) as AdminSimpleCmsListResponse;
      const religionPayload =
        (await religionResponse.json()) as AdminSimpleCmsListResponse;
      const countryPayload =
        (await countryResponse.json()) as AdminReferenceDataListResponse;
      setRoles(rolePayload.data.data.filter(({ status }) => status === 1));
      setGenders(genderPayload.data.data);
      setReligions(religionPayload.data.data);
      setCountries(
        countryPayload.data.data.filter(
          (item): item is AdminCountry => "en_short_name" in item,
        ),
      );
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "User form reference data could not be loaded.",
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

  const openCreate = () => {
    clearFeedback();
    setEditing(null);
    setForm(newForm());
    setFormTab("account");
    setDialogOpen(true);
  };

  const openEdit = async (item: AdminUserItem) => {
    clearFeedback();
    setSaving(true);
    try {
      const response = await fetch(`/api/backend/admin/users/${item.id}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as AdminUserResponse & {
        message?: string;
      };
      if (!response.ok || !payload.data) {
        throw new Error(payload.message ?? "User could not be loaded.");
      }
      setEditing(payload.data);
      setForm(toForm(payload.data));
      setFormTab("account");
      setDialogOpen(true);
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "User could not be loaded.",
      );
    } finally {
      setSaving(false);
    }
  };

  const validate = () => {
    const requiredAccount = [
      form.first_name,
      form.last_name,
      form.email,
      form.mobile,
      form.dob,
    ];
    if (requiredAccount.some((value) => !value.trim())) {
      setFormTab("account");
      return "First name, last name, email, mobile, and date of birth are required.";
    }
    if (!editing && (!form.password || !form.password_confirmation)) {
      setFormTab("account");
      return "Password and password confirmation are required for a new user.";
    }
    if (form.password !== form.password_confirmation) {
      setFormTab("account");
      return "Passwords do not match.";
    }
    const passwordPattern =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).{8,128}$/;
    if (form.password && !passwordPattern.test(form.password)) {
      setFormTab("account");
      return "Password needs 8+ characters with upper, lower, number, and symbol.";
    }
    const present = [
      form.pre_country,
      form.pre_srteet_address,
      form.pre_city,
      form.pre_provience,
      form.pre_zip,
    ];
    if (present.some(Boolean) && present.some((value) => !value.trim())) {
      setFormTab("address");
      return "Complete every present-address field or leave the address empty.";
    }
    const permanent = [
      form.per_country,
      form.per_srteet_address,
      form.per_city,
      form.per_provience,
      form.per_zip,
    ];
    if (
      !form.same_as_present_address &&
      permanent.some(Boolean) &&
      permanent.some((value) => !value.trim())
    ) {
      setFormTab("address");
      return "Complete every permanent-address field or leave it empty.";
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
      const payload: Record<string, unknown> = {
        ...form,
        first_name: form.first_name.trim(),
        middle_name: form.middle_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim(),
        ccode: form.ccode.trim(),
        mobile: form.mobile.trim(),
        role_id: form.role_id || undefined,
        religion_id: form.religion_id || undefined,
        gender: form.gender || undefined,
        nationality_id: form.nationality_id || undefined,
      };
      if (!form.password) {
        delete payload.password;
        delete payload.password_confirmation;
      }
      if (!form.photo.trim()) delete payload.photo;
      const response = await fetch(
        editing
          ? `/api/backend/admin/users/${editing.id}`
          : "/api/backend/admin/users",
        {
          method: editing ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "User could not be saved."),
        );
      }
      const wasEditing = Boolean(editing);
      setDialogOpen(false);
      setEditing(null);
      if (!wasEditing && page !== 1) setPage(1);
      else await load();
      setMessage(wasEditing ? "User updated." : "User created.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "User could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (item: AdminUserItem) => {
    clearFeedback();
    setSaving(true);
    try {
      const response = await fetch(`/api/backend/admin/users/${item.id}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: item.status !== 1 }),
      });
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "User status could not be updated."),
        );
      }
      await load();
      setMessage(
        `${item.name} is now ${item.status === 1 ? "inactive" : "active"}.`,
      );
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "User status could not be updated.",
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!pendingDelete) return;
    clearFeedback();
    setSaving(true);
    try {
      const response = await fetch(
        `/api/backend/admin/users/${pendingDelete.id}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "User could not be deleted."),
        );
      }
      setPendingDelete(null);
      await load();
      setMessage("User moved to trash.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "User could not be deleted.",
      );
    } finally {
      setSaving(false);
    }
  };

  const restore = async (item: AdminUserItem) => {
    clearFeedback();
    setSaving(true);
    try {
      const response = await fetch(
        `/api/backend/admin/users/restore/${item.id}`,
        { method: "POST" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "User could not be restored."),
        );
      }
      await load();
      setMessage("User restored and activated.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "User could not be restored.",
      );
    } finally {
      setSaving(false);
    }
  };

  const summaryCards = [
    [
      "Total users",
      summary.total_users,
      UsersRound,
      "bg-[#eeeaff] text-[#694fe5]",
    ],
    [
      "Verified",
      summary.total_verified_users,
      UserCheck,
      "bg-emerald-50 text-emerald-700",
    ],
    ["Active", summary.total_active_users, Activity, "bg-sky-50 text-sky-700"],
    [
      "With role",
      summary.total_users_with_user_types,
      ShieldCheck,
      "bg-amber-50 text-amber-700",
    ],
  ] as const;

  return (
    <div className="mx-auto max-w-[1380px] space-y-6">
      <AdminPageHeader
        eyebrow="User management"
        title="Users"
        description="Create complete back-office profiles, assign roles and workspaces, manage personal details and addresses, and recover deleted accounts."
        icon={UsersRound}
        action={
          permissions.add && filter !== "trashed" ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white"
            >
              <Plus className="size-4" /> Add user
            </button>
          ) : undefined
        }
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map(([label, value, Icon, tone]) => (
          <article
            key={label}
            className="flex items-center justify-between rounded-2xl border border-[#dfe4e8] bg-white p-5 shadow-sm"
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#85919b]">
                {label}
              </p>
              <p className="mt-2 text-3xl font-black text-[#252d35]">
                {value.toLocaleString()}
              </p>
            </div>
            <span
              className={`grid size-11 place-items-center rounded-xl ${tone}`}
            >
              <Icon className="size-5" />
            </span>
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
          className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_220px_auto]"
        >
          <label className="relative">
            <span className="sr-only">Search users</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="Search name, email, or phone…"
            />
          </label>
          <select
            value={filter}
            onChange={(event) => {
              clearFeedback();
              setPage(1);
              setFilter(event.target.value as UserFilter);
            }}
            className="filter-control"
            aria-label="Filter users"
          >
            <option value="all">All users</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="trashed">Trash</option>
          </select>
          <button
            type="submit"
            className="rounded-xl bg-[#1d1f23] px-5 py-3 text-sm font-semibold text-white"
          >
            Search
          </button>
        </form>
        <div className="mt-3 flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[#72808c]">
            {total.toLocaleString()} matching user{total === 1 ? "" : "s"}
          </p>
          {message ? (
            <p
              role={isError ? "alert" : "status"}
              className={
                isError
                  ? "font-semibold text-red-600"
                  : "font-semibold text-[#5f52bd]"
              }
            >
              {message}
            </p>
          ) : null}
        </div>
      </section>

      {loading ? (
        <div className="empty-panel">Loading users…</div>
      ) : items.length ? (
        <section className="grid gap-4 lg:grid-cols-2">
          {items.map((item) => (
            <UserCard
              key={item.id}
              item={item}
              trashed={filter === "trashed"}
              permissions={permissions}
              saving={saving}
              onEdit={() => void openEdit(item)}
              onDelete={() => setPendingDelete(item)}
              onRestore={() => void restore(item)}
              onStatus={() => void toggleStatus(item)}
            />
          ))}
        </section>
      ) : (
        <div className="empty-panel">No users match the current filters.</div>
      )}

      <div className="flex flex-col gap-3 rounded-2xl border border-[#dfe4e8] bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-xs text-[#7b8793]">
          Page {page} of {Math.max(lastPage, 1)}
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

      {dialogOpen ? (
        <UserDialog
          editing={editing}
          form={form}
          setForm={setForm}
          tab={formTab}
          setTab={setFormTab}
          roles={roles}
          genders={genders}
          religions={religions}
          countries={countries}
          saving={saving}
          onDirty={clearFeedback}
          onClose={() => setDialogOpen(false)}
          onSubmit={save}
        />
      ) : null}

      {pendingDelete ? (
        <div
          className="fixed inset-0 z-[80] grid place-items-center bg-black/45 p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="user-delete-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">Confirm deletion</p>
            <h2 id="user-delete-title" className="mt-1 text-2xl font-bold">
              Move {pendingDelete.name} to trash?
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#66727d]">
              Sign-in access will stop immediately. The account can be restored
              later from the Trash filter.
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

function UserCard({
  item,
  trashed,
  permissions,
  saving,
  onEdit,
  onDelete,
  onRestore,
  onStatus,
}: {
  item: AdminUserItem;
  trashed: boolean;
  permissions: AdminPermissions;
  saving: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onRestore: () => void;
  onStatus: () => void;
}) {
  return (
    <article className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-4">
          <span
            className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#eeeaff] bg-cover bg-center text-lg font-black text-[#694fe5]"
            style={
              item.photo ? { backgroundImage: `url(${item.photo})` } : undefined
            }
            aria-label={item.photo ? `${item.name} profile photo` : undefined}
          >
            {item.photo ? (
              <span className="sr-only">{item.name}</span>
            ) : (
              initials(item)
            )}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-black text-[#252d35]">
                {item.name}
              </h2>
              {item.is_verify ? (
                <ShieldCheck
                  className="size-4 text-emerald-600"
                  aria-label="Verified"
                />
              ) : null}
            </div>
            <p className="mt-1 truncate text-sm text-[#74818c]">{item.email}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {item.user_role ? (
                <span className="status-badge bg-[#1d1f23] text-white">
                  {item.user_role.role_name}
                </span>
              ) : null}
              {item.user_type.map(({ slug, name }) => (
                <span
                  key={slug}
                  className="status-badge bg-[#f0edff] text-[#654ae2]"
                >
                  {workspaceLabel(name)}
                </span>
              ))}
            </div>
          </div>
        </div>
        <span
          className={`status-badge self-start ${item.status === 1 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}
        >
          {item.status === 1 ? "Active" : "Inactive"}
        </span>
      </div>
      <dl className="grid gap-3 border-y border-[#edf0f2] bg-[#fbfcfd] p-5 text-sm sm:grid-cols-2">
        <div className="flex min-w-0 items-center gap-2 text-[#66727d]">
          <Phone className="size-4 shrink-0 text-[#8a78ec]" />
          <span className="truncate">{item.phone || "No phone"}</span>
        </div>
        <div className="flex min-w-0 items-center gap-2 text-[#66727d]">
          <BriefcaseBusiness className="size-4 shrink-0 text-[#8a78ec]" />
          <span className="truncate">{item.profession || "No occupation"}</span>
        </div>
        <div className="flex min-w-0 items-center gap-2 text-[#66727d]">
          <MapPin className="size-4 shrink-0 text-[#8a78ec]" />
          <span className="truncate">
            {item.user_info.pre_city ||
              item.user_info.presentCountryInfo?.en_short_name ||
              "No address"}
          </span>
        </div>
        <div className="flex min-w-0 items-center gap-2 text-[#66727d]">
          <CalendarDays className="size-4 shrink-0 text-[#8a78ec]" />
          <span>Joined {new Date(item.created_at).toLocaleDateString()}</span>
        </div>
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-2 p-4">
        <Link
          href={`/admin-panel/registrations/${item.id}`}
          className="text-xs font-bold text-[#6750e6] hover:underline"
        >
          View profile
        </Link>
        <div className="flex flex-wrap justify-end gap-2">
          {trashed ? (
            permissions.delete ? (
              <button
                type="button"
                disabled={saving}
                onClick={onRestore}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-700 disabled:opacity-50"
              >
                <RotateCcw className="size-3.5" /> Restore
              </button>
            ) : null
          ) : (
            <>
              {permissions.edit ? (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={onStatus}
                    className="rounded-lg border border-[#dfe4e8] px-3 py-2 text-xs font-bold disabled:opacity-50"
                  >
                    {item.status === 1 ? "Deactivate" : "Activate"}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={onEdit}
                    className="icon-action"
                    aria-label={`Edit ${item.name}`}
                  >
                    <Pencil className="size-4" />
                  </button>
                </>
              ) : null}
              {permissions.delete ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={onDelete}
                  className="icon-action text-red-600"
                  aria-label={`Delete ${item.name}`}
                >
                  <Trash2 className="size-4" />
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>
    </article>
  );
}

function UserDialog({
  editing,
  form,
  setForm,
  tab,
  setTab,
  roles,
  genders,
  religions,
  countries,
  saving,
  onDirty,
  onClose,
  onSubmit,
}: {
  editing: AdminUserItem | null;
  form: UserForm;
  setForm: React.Dispatch<React.SetStateAction<UserForm>>;
  tab: FormTab;
  setTab: React.Dispatch<React.SetStateAction<FormTab>>;
  roles: AdminRole[];
  genders: AdminSimpleCmsItem[];
  religions: AdminSimpleCmsItem[];
  countries: AdminCountry[];
  saving: boolean;
  onDirty: () => void;
  onClose: () => void;
  onSubmit: (event: FormEvent) => Promise<void>;
}) {
  const update = <K extends keyof UserForm>(key: K, value: UserForm[K]) => {
    onDirty();
    setForm((current) => ({ ...current, [key]: value }));
  };

  const setSameAddress = (checked: boolean) => {
    onDirty();
    setForm((current) => ({
      ...current,
      same_as_present_address: checked,
      ...(checked
        ? {
            per_country: current.pre_country,
            per_srteet_address: current.pre_srteet_address,
            per_city: current.pre_city,
            per_provience: current.pre_provience,
            per_zip: current.pre_zip,
          }
        : {}),
    }));
  };

  const uploadPhoto = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 1_500_000) return;
    const reader = new FileReader();
    reader.addEventListener("load", () =>
      update("photo", String(reader.result)),
    );
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-[70] overflow-y-auto bg-black/50 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-dialog-title"
    >
      <form
        onSubmit={(event) => void onSubmit(event)}
        className="mx-auto my-3 w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-[#e7eaed] px-5 py-5 sm:px-7">
          <div>
            <p className="section-eyebrow">User management</p>
            <h2 id="user-dialog-title" className="mt-1 text-2xl font-black">
              {editing ? `Edit ${editing.name}` : "Create user"}
            </h2>
            <p className="mt-1 text-sm text-[#74818c]">
              {editing
                ? "Leave the password blank to keep the current password."
                : "Complete the account details, then add optional profile and address information."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="icon-action"
            aria-label="Close user dialog"
          >
            <X className="size-5" />
          </button>
        </header>

        <nav
          className="grid grid-cols-3 border-b border-[#e7eaed]"
          aria-label="User form sections"
        >
          {(
            [
              ["account", "1", "Account"],
              ["personal", "2", "Personal"],
              ["address", "3", "Address"],
            ] as const
          ).map(([value, number, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className={`flex items-center justify-center gap-2 px-3 py-4 text-sm font-bold ${tab === value ? "border-b-2 border-[#7b61ff] bg-[#f8f6ff] text-[#654ae2]" : "text-[#74818c]"}`}
            >
              <span
                className={`grid size-6 place-items-center rounded-full text-xs ${tab === value ? "bg-[#7b61ff] text-white" : "bg-[#edf0f2]"}`}
              >
                {tab === value ? <Check className="size-3.5" /> : number}
              </span>
              {label}
            </button>
          ))}
        </nav>

        <div className="max-h-[62vh] overflow-y-auto p-5 sm:p-7">
          {tab === "account" ? (
            <div className="space-y-6">
              <section className="grid gap-5 lg:grid-cols-[180px_1fr]">
                <div>
                  <span
                    className="mx-auto grid size-28 place-items-center rounded-3xl bg-[#eeeaff] bg-cover bg-center text-2xl font-black text-[#694fe5]"
                    style={
                      form.photo
                        ? { backgroundImage: `url(${form.photo})` }
                        : undefined
                    }
                  >
                    {form.photo ? (
                      <span className="sr-only">Selected photo</span>
                    ) : (
                      <UserRound className="size-10" />
                    )}
                  </span>
                  <label className="mt-3 block cursor-pointer rounded-xl border border-dashed border-[#bfc7cd] px-3 py-2 text-center text-xs font-bold text-[#6750e6]">
                    Upload photo
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(event) => uploadPhoto(event.target.files?.[0])}
                    />
                  </label>
                  <p className="mt-2 text-center text-[11px] text-[#8a96a0]">
                    PNG/JPG, max 1.5 MB
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="First name" required>
                    <input
                      autoFocus
                      value={form.first_name}
                      onChange={(event) =>
                        update("first_name", event.target.value)
                      }
                      className="filter-control"
                      maxLength={120}
                    />
                  </Field>
                  <Field label="Middle name">
                    <input
                      value={form.middle_name}
                      onChange={(event) =>
                        update("middle_name", event.target.value)
                      }
                      className="filter-control"
                      maxLength={120}
                    />
                  </Field>
                  <Field label="Last name" required>
                    <input
                      value={form.last_name}
                      onChange={(event) =>
                        update("last_name", event.target.value)
                      }
                      className="filter-control"
                      maxLength={120}
                    />
                  </Field>
                  <Field label="Email" required>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(event) => update("email", event.target.value)}
                      className="filter-control"
                      maxLength={320}
                    />
                  </Field>
                  <Field label="Country code" required>
                    <select
                      value={form.ccode}
                      onChange={(event) => update("ccode", event.target.value)}
                      className="filter-control"
                    >
                      <option value="+880">+880 Bangladesh</option>
                      <option value="+1">+1 USA/Canada</option>
                      <option value="+44">+44 United Kingdom</option>
                      <option value="+91">+91 India</option>
                      <option value="+971">+971 UAE</option>
                    </select>
                  </Field>
                  <Field label="Mobile" required>
                    <input
                      inputMode="numeric"
                      value={form.mobile}
                      onChange={(event) =>
                        update("mobile", event.target.value.replace(/\D/g, ""))
                      }
                      className="filter-control"
                      minLength={6}
                      maxLength={18}
                    />
                  </Field>
                  <Field label="Date of birth" required>
                    <input
                      type="date"
                      max={new Date().toISOString().slice(0, 10)}
                      value={form.dob}
                      onInput={(event) =>
                        update("dob", event.currentTarget.value)
                      }
                      onChange={(event) => update("dob", event.target.value)}
                      className="filter-control"
                    />
                  </Field>
                  <Field
                    label={editing ? "New password" : "Password"}
                    required={!editing}
                  >
                    <input
                      type="password"
                      value={form.password}
                      onChange={(event) =>
                        update("password", event.target.value)
                      }
                      className="filter-control"
                      autoComplete="new-password"
                      minLength={8}
                    />
                  </Field>
                  <Field label="Confirm password" required={!editing}>
                    <input
                      type="password"
                      value={form.password_confirmation}
                      onChange={(event) =>
                        update("password_confirmation", event.target.value)
                      }
                      className="filter-control"
                      autoComplete="new-password"
                    />
                  </Field>
                </div>
              </section>

              <section className="grid gap-4 border-t border-[#edf0f2] pt-5 lg:grid-cols-2">
                <Field label="Administrative role">
                  <select
                    value={form.role_id}
                    onChange={(event) => update("role_id", event.target.value)}
                    className="filter-control"
                  >
                    <option value="">No administrative role</option>
                    {roles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.role_name}
                      </option>
                    ))}
                  </select>
                </Field>
                <fieldset>
                  <legend className="text-sm font-semibold text-[#37414a]">
                    Workspace access
                  </legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {workspaceOptions.map(([value, label]) => (
                      <label
                        key={value}
                        className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold ${form.user_types.includes(value) ? "border-[#7b61ff] bg-[#f0edff] text-[#654ae2]" : "border-[#dfe4e8] text-[#66727d]"}`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={form.user_types.includes(value)}
                          onChange={(event) =>
                            update(
                              "user_types",
                              event.target.checked
                                ? [...form.user_types, value]
                                : form.user_types.filter(
                                    (item) => item !== value,
                                  ),
                            )
                          }
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </section>

              <section className="grid gap-3 sm:grid-cols-2">
                <Toggle
                  label="Email verified"
                  description="Mark this account as verified."
                  checked={form.is_verify}
                  onChange={(value) => update("is_verify", value)}
                />
                <Toggle
                  label="Active account"
                  description="Allow this user to sign in."
                  checked={form.status}
                  onChange={(value) => update("status", value)}
                />
              </section>
            </div>
          ) : null}

          {tab === "personal" ? (
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Gender">
                <select
                  value={form.gender}
                  onChange={(event) => update("gender", event.target.value)}
                  className="filter-control"
                >
                  <option value="">Select gender</option>
                  {genders.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.gender_name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Religion">
                <select
                  value={form.religion_id}
                  onChange={(event) =>
                    update("religion_id", event.target.value)
                  }
                  className="filter-control"
                >
                  <option value="">Select religion</option>
                  {religions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.religion_name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Occupation">
                <input
                  value={form.occupation}
                  onChange={(event) => update("occupation", event.target.value)}
                  className="filter-control"
                  maxLength={180}
                  placeholder="Property operations specialist"
                />
              </Field>
              <Field label="Nationality">
                <select
                  value={form.nationality_id}
                  onChange={(event) =>
                    update("nationality_id", event.target.value)
                  }
                  className="filter-control"
                >
                  <option value="">Select nationality</option>
                  {countries.map((country) => (
                    <option key={country.id} value={country.id}>
                      {country.nationality}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="sm:col-span-2">
                <Field label="Vulnerability or accessibility information">
                  <textarea
                    value={form.vulnerability_info}
                    onChange={(event) =>
                      update("vulnerability_info", event.target.value)
                    }
                    className="filter-control min-h-28 resize-y"
                    maxLength={1000}
                    placeholder="Optional support information administrators should know."
                  />
                </Field>
              </div>
            </div>
          ) : null}

          {tab === "address" ? (
            <div className="grid gap-6 lg:grid-cols-2">
              <AddressFields
                prefix="Present"
                form={form}
                update={update}
                countries={countries}
              />
              <section className="rounded-2xl border border-[#dfe4e8] p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-black text-[#2d353c]">
                      Permanent address
                    </p>
                    <p className="mt-1 text-xs text-[#7b8793]">
                      Where official correspondence should be sent.
                    </p>
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[#6750e6]">
                    <input
                      type="checkbox"
                      checked={form.same_as_present_address}
                      onChange={(event) => setSameAddress(event.target.checked)}
                      className="size-4"
                    />
                    Same as present
                  </label>
                </div>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <Field label="Country">
                    <select
                      disabled={form.same_as_present_address}
                      value={form.per_country}
                      onChange={(event) =>
                        update("per_country", event.target.value)
                      }
                      className="filter-control disabled:bg-slate-50"
                    >
                      <option value="">Select country</option>
                      {countries.map((country) => (
                        <option key={country.id} value={country.id}>
                          {country.en_short_name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Street address">
                    <input
                      disabled={form.same_as_present_address}
                      value={form.per_srteet_address}
                      onChange={(event) =>
                        update("per_srteet_address", event.target.value)
                      }
                      className="filter-control disabled:bg-slate-50"
                    />
                  </Field>
                  <Field label="City">
                    <input
                      disabled={form.same_as_present_address}
                      value={form.per_city}
                      onChange={(event) =>
                        update("per_city", event.target.value)
                      }
                      className="filter-control disabled:bg-slate-50"
                    />
                  </Field>
                  <Field label="Province / state">
                    <input
                      disabled={form.same_as_present_address}
                      value={form.per_provience}
                      onChange={(event) =>
                        update("per_provience", event.target.value)
                      }
                      className="filter-control disabled:bg-slate-50"
                    />
                  </Field>
                  <Field label="Postal code">
                    <input
                      disabled={form.same_as_present_address}
                      value={form.per_zip}
                      onChange={(event) =>
                        update("per_zip", event.target.value)
                      }
                      className="filter-control disabled:bg-slate-50"
                    />
                  </Field>
                </div>
              </section>
            </div>
          ) : null}
        </div>

        <footer className="flex flex-col-reverse gap-3 border-t border-[#e7eaed] bg-[#fbfcfd] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <p className="text-xs text-[#83909a]">
            Required account fields are validated before saving.
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="pagination-link">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              {saving ? "Saving…" : editing ? "Update user" : "Create user"}
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
}

function AddressFields({
  form,
  update,
  countries,
}: {
  prefix: "Present";
  form: UserForm;
  update: <K extends keyof UserForm>(key: K, value: UserForm[K]) => void;
  countries: AdminCountry[];
}) {
  return (
    <section className="rounded-2xl border border-[#dfe4e8] p-5">
      <p className="text-sm font-black text-[#2d353c]">Present address</p>
      <p className="mt-1 text-xs text-[#7b8793]">
        All fields become required when an address is started.
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Country">
          <select
            value={form.pre_country}
            onChange={(event) => update("pre_country", event.target.value)}
            className="filter-control"
          >
            <option value="">Select country</option>
            {countries.map((country) => (
              <option key={country.id} value={country.id}>
                {country.en_short_name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Street address">
          <input
            value={form.pre_srteet_address}
            onChange={(event) =>
              update("pre_srteet_address", event.target.value)
            }
            className="filter-control"
          />
        </Field>
        <Field label="City">
          <input
            value={form.pre_city}
            onChange={(event) => update("pre_city", event.target.value)}
            className="filter-control"
          />
        </Field>
        <Field label="Province / state">
          <input
            value={form.pre_provience}
            onChange={(event) => update("pre_provience", event.target.value)}
            className="filter-control"
          />
        </Field>
        <Field label="Postal code">
          <input
            value={form.pre_zip}
            onChange={(event) => update("pre_zip", event.target.value)}
            className="filter-control"
          />
        </Field>
      </div>
    </section>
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
    <label className="block text-sm font-semibold text-[#37414a]">
      {label} {required ? <span className="text-red-500">*</span> : null}
      <span className="mt-2 block">{children}</span>
    </label>
  );
}

function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#dfe4e8] p-4">
      <span>
        <b className="block text-sm">{label}</b>
        <span className="text-xs text-[#7b8793]">{description}</span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-5 accent-[#7b61ff]"
      />
    </label>
  );
}
