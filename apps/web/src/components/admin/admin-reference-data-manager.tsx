"use client";

import {
  Database,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AdminPageHeader } from "./admin-page-header";
import type {
  AdminCountry,
  AdminPermissions,
  AdminReferenceDataItem,
  AdminReferenceDataListResponse,
} from "@/types/admin";

export type ReferenceDataResource = "countries" | "currencies";

const configs = {
  countries: {
    title: "Countries",
    singular: "Country",
    description:
      "Maintain the ISO-style country and nationality options used across HeyHomex user records.",
  },
  currencies: {
    title: "Currencies",
    singular: "Currency",
    description:
      "Manage currency codes and exchange rates used by pricing and reporting workflows.",
  },
} as const;

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const emptyForm = {
  name: "",
  code: "",
  exchange_rate: "",
  num_code: "",
  alpha_2_code: "",
  alpha_3_code: "",
  en_short_name: "",
  nationality: "",
  status: 0 as 0 | 1,
};

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string };
  return payload.message ?? fallback;
};

const isCountry = (item: AdminReferenceDataItem): item is AdminCountry =>
  "en_short_name" in item;

export function AdminReferenceDataManager({
  resource,
}: {
  resource: ReferenceDataResource;
}) {
  const config = configs[resource];
  const [items, setItems] = useState<AdminReferenceDataItem[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] = useState<AdminReferenceDataItem | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<AdminReferenceDataItem | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState("");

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
        | AdminReferenceDataListResponse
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

  const itemName = (item: AdminReferenceDataItem) =>
    isCountry(item) ? item.en_short_name : item.name;

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setMessage("");
    setDialogOpen(true);
  };

  const openEdit = (item: AdminReferenceDataItem) => {
    setEditing(item);
    setMessage("");
    setForm(
      isCountry(item)
        ? {
            ...emptyForm,
            num_code: String(item.num_code),
            alpha_2_code: item.alpha_2_code,
            alpha_3_code: item.alpha_3_code,
            en_short_name: item.en_short_name,
            nationality: item.nationality,
            status: item.status,
          }
        : {
            ...emptyForm,
            name: item.name,
            code: item.code,
            exchange_rate: String(item.exchange_rate),
            status: item.status,
          },
    );
    setDialogOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const countryBody = {
      num_code: Number(form.num_code),
      alpha_2_code: form.alpha_2_code.trim().toUpperCase(),
      alpha_3_code: form.alpha_3_code.trim().toUpperCase(),
      en_short_name: form.en_short_name.trim(),
      nationality: form.nationality.trim(),
      status: form.status,
    };
    const currencyBody = {
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      exchange_rate: Number(form.exchange_rate),
      status: form.status,
    };
    const validCountry =
      countryBody.en_short_name &&
      countryBody.nationality &&
      /^[A-Z]{2}$/.test(countryBody.alpha_2_code) &&
      /^[A-Z]{3}$/.test(countryBody.alpha_3_code) &&
      Number.isInteger(countryBody.num_code) &&
      countryBody.num_code >= 1 &&
      countryBody.num_code <= 999;
    const validCurrency =
      currencyBody.name &&
      currencyBody.code &&
      Number.isFinite(currencyBody.exchange_rate) &&
      currencyBody.exchange_rate > 0;
    if (resource === "countries" ? !validCountry : !validCurrency) {
      setMessage(
        resource === "countries"
          ? "Country name, nationality, numeric code, and valid alpha codes are required."
          : "Currency name, code, and a positive exchange rate are required.",
      );
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/backend/admin/${resource}${editing ? `/${editing.id}` : ""}`,
        {
          method: editing ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(
            resource === "countries" ? countryBody : currencyBody,
          ),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(
            response,
            `${config.singular} could not be saved.`,
          ),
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
      setMessage(
        error instanceof Error
          ? error.message
          : `${config.singular} could not be saved.`,
      );
    } finally {
      setSaving(false);
    }
  };

  const restore = async (item: AdminReferenceDataItem) => {
    setMessage("");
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
      setMessage(
        error instanceof Error
          ? error.message
          : `${config.singular} could not be restored.`,
      );
    }
  };

  const remove = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setMessage("");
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
      if (items.length === 1 && page > 1) setPage((value) => value - 1);
      else await load();
      setMessage(`${config.singular} moved to trash.`);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : `${config.singular} could not be deleted.`,
      );
    } finally {
      setDeleting(false);
    }
  };

  const setFormField = (field: keyof typeof emptyForm, value: string) =>
    setForm((current) => ({ ...current, [field]: value }));

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Reference data"
        title={config.title}
        description={config.description}
        icon={Database}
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

      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setMessage("");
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
              setMessage("");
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
              setMessage("");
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
          <p className="mt-3 text-sm text-[#5b6670]" role="status">
            {message}
          </p>
        ) : null}
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[820px]">
            <thead>
              <tr>
                {resource === "countries" ? (
                  <>
                    <th>Country</th>
                    <th>Nationality</th>
                    <th>Numeric code</th>
                    <th>Alpha-2</th>
                    <th>Alpha-3</th>
                  </>
                ) : (
                  <>
                    <th>Name</th>
                    <th>Code</th>
                    <th>Exchange rate</th>
                  </>
                )}
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  {isCountry(item) ? (
                    <>
                      <td className="font-bold">{item.en_short_name}</td>
                      <td>{item.nationality}</td>
                      <td>{item.num_code}</td>
                      <td>{item.alpha_2_code}</td>
                      <td>{item.alpha_3_code}</td>
                    </>
                  ) : (
                    <>
                      <td className="font-bold">{item.name}</td>
                      <td>{item.code}</td>
                      <td>{item.exchange_rate}</td>
                    </>
                  )}
                  <td>
                    <span
                      className={`status-badge ${item.status ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}
                    >
                      {item.status ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>
                    <div className="flex justify-end gap-2">
                      {!trashed && permissions.edit ? (
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="rounded-lg border border-[#dfe4e8] p-2"
                          aria-label={`Edit ${itemName(item)}`}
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
                          className="rounded-lg border border-[#dfe4e8] p-2"
                          aria-label={`${trashed ? "Restore" : "Delete"} ${itemName(item)}`}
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
        {loading ? (
          <p className="p-8 text-center text-sm text-[#7b8793]">
            Loading {config.title.toLowerCase()}…
          </p>
        ) : null}
        {!loading && items.length === 0 ? (
          <div className="empty-panel m-5">
            No {config.title.toLowerCase()} match the current filters.
          </div>
        ) : null}
        <div className="flex flex-col gap-3 border-t border-[#edf0f2] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-[#7b8793]">
            {total} total · Page {page} of {lastPage}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => {
                setMessage("");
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
                setMessage("");
                setPage((value) => value + 1);
              }}
              className="pagination-link disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {dialogOpen ? (
        <div
          className="fixed inset-0 z-[70] grid place-items-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reference-data-dialog-title"
        >
          <form
            onSubmit={save}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="section-eyebrow">Reference record</p>
                <h2
                  id="reference-data-dialog-title"
                  className="mt-1 text-2xl font-bold"
                >
                  {editing
                    ? `Edit ${config.singular.toLowerCase()}`
                    : `Create ${config.singular.toLowerCase()}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDialogOpen(false)}
                className="rounded-lg border p-2"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {resource === "countries" ? (
                <>
                  <ReferenceInput
                    label="Country name"
                    value={form.en_short_name}
                    placeholder="e.g. United States"
                    onChange={(value) => setFormField("en_short_name", value)}
                  />
                  <ReferenceInput
                    label="Nationality"
                    value={form.nationality}
                    placeholder="e.g. American"
                    onChange={(value) => setFormField("nationality", value)}
                  />
                  <ReferenceInput
                    label="Numeric code"
                    value={form.num_code}
                    placeholder="e.g. 840"
                    type="number"
                    onChange={(value) => setFormField("num_code", value)}
                  />
                  <ReferenceInput
                    label="Alpha-2 code"
                    value={form.alpha_2_code}
                    placeholder="e.g. US"
                    maxLength={2}
                    onChange={(value) => setFormField("alpha_2_code", value)}
                  />
                  <ReferenceInput
                    label="Alpha-3 code"
                    value={form.alpha_3_code}
                    placeholder="e.g. USA"
                    maxLength={3}
                    onChange={(value) => setFormField("alpha_3_code", value)}
                  />
                </>
              ) : (
                <>
                  <ReferenceInput
                    label="Name"
                    value={form.name}
                    placeholder="e.g. US Dollar"
                    onChange={(value) => setFormField("name", value)}
                  />
                  <ReferenceInput
                    label="Code"
                    value={form.code}
                    placeholder="e.g. USD"
                    maxLength={10}
                    onChange={(value) => setFormField("code", value)}
                  />
                  <ReferenceInput
                    label="Exchange rate"
                    value={form.exchange_rate}
                    placeholder="e.g. 1.00"
                    type="number"
                    step="0.000001"
                    onChange={(value) => setFormField("exchange_rate", value)}
                  />
                </>
              )}
            </div>
            <label className="mt-4 flex items-center gap-3 rounded-xl border border-[#dfe4e8] p-4">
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
                  Make this reference record available to connected workflows.
                </span>
              </span>
            </label>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDialogOpen(false)}
                className="pagination-link"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {saving ? "Saving…" : `Save ${config.singular.toLowerCase()}`}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {pendingDelete ? (
        <div
          className="fixed inset-0 z-[75] grid place-items-center bg-black/45 p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="reference-data-delete-title"
          aria-describedby="reference-data-delete-description"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">Confirm deletion</p>
            <h2
              id="reference-data-delete-title"
              className="mt-1 text-2xl font-bold"
            >
              Move {itemName(pendingDelete)} to trash?
            </h2>
            <p
              id="reference-data-delete-description"
              className="mt-3 text-sm leading-6 text-[#66727d]"
            >
              The record will be hidden from active lists and can be restored
              from the trash filter.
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
                {deleting ? "Deleting…" : "Move to trash"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ReferenceInput({
  label,
  value,
  placeholder,
  type = "text",
  step,
  maxLength = 120,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  type?: "text" | "number";
  step?: string;
  maxLength?: number;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="filter-control mt-2"
        placeholder={placeholder}
        type={type}
        step={step}
        maxLength={maxLength}
      />
    </label>
  );
}
