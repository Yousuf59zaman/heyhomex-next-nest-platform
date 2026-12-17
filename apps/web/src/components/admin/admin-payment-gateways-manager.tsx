"use client";

import {
  Landmark,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type {
  AdminPaymentGateway,
  AdminPaymentGatewayListResponse,
  AdminPaymentGatewayMutationResponse,
  AdminPermissions,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

interface GatewayVariable {
  key: string;
  value: string;
}

interface GatewayForm {
  name: string;
  status: 0 | 1;
  variables: GatewayVariable[];
}

const emptyVariable = (): GatewayVariable => ({ key: "", value: "" });
const emptyForm = (): GatewayForm => ({
  name: "",
  status: 0,
  variables: [emptyVariable()],
});

export function AdminPaymentGatewaysManager() {
  const [items, setItems] = useState<AdminPaymentGateway[]>([]);
  const [permissions, setPermissions] = useState<AdminPermissions>({
    add: false,
    edit: false,
    delete: false,
  });
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] = useState<AdminPaymentGateway | null>(null);
  const [form, setForm] = useState<GatewayForm>(emptyForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingDelete, setPendingDelete] =
    useState<AdminPaymentGateway | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const load = useCallback(
    async (clearMessage = true) => {
      await Promise.resolve();
      setLoading(true);
      if (clearMessage) setMessage("");
      try {
        const response = await fetch(
          "/api/backend/admin/payment-gateways/all",
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              paginate: true,
              page,
              length: 10,
              search,
              status: status ? Number(status) : "",
              trashed: trashed ? "only" : "",
            }),
          },
        );
        const payload =
          (await response.json()) as AdminPaymentGatewayListResponse & {
            message?: string;
          };
        if (!response.ok) {
          throw new Error(
            payload.message ?? "Payment gateways could not be loaded.",
          );
        }
        setItems(payload.data.data);
        setLastPage(payload.data.meta.last_page);
        setTotal(payload.data.meta.total);
        setPermissions(payload.data.permissions);
      } catch (error) {
        setItems([]);
        setIsError(true);
        setMessage(
          error instanceof Error
            ? error.message
            : "Payment gateways could not be loaded.",
        );
      } finally {
        setLoading(false);
      }
    },
    [page, search, status, trashed],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setMessage("");
    setDialogOpen(true);
  };

  const openEdit = (item: AdminPaymentGateway) => {
    const variables = Object.entries(item.param).map(([key, value]) => ({
      key,
      value,
    }));
    setEditing(item);
    setForm({
      name: item.name,
      status: item.status,
      variables: variables.length ? variables : [emptyVariable()],
    });
    setMessage("");
    setDialogOpen(true);
  };

  const updateVariable = (index: number, changes: Partial<GatewayVariable>) => {
    setForm((current) => ({
      ...current,
      variables: current.variables.map((variable, variableIndex) =>
        variableIndex === index ? { ...variable, ...changes } : variable,
      ),
    }));
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const name = form.name.trim();
    const populated = form.variables
      .map(({ key, value }) => ({ key: key.trim(), value: value.trim() }))
      .filter(({ key, value }) => key || value);
    if (!name) {
      setIsError(true);
      return setMessage("Gateway name is required.");
    }
    if (populated.some(({ key }) => !key)) {
      setIsError(true);
      return setMessage("Every gateway variable value needs a key.");
    }
    if (new Set(populated.map(({ key }) => key)).size !== populated.length) {
      setIsError(true);
      return setMessage("Gateway variable keys must be unique.");
    }
    const param = Object.fromEntries(
      populated.map(({ key, value }) => [key, value]),
    );
    setSaving(true);
    setMessage("");
    try {
      const path = editing ? `/${editing.id}` : "";
      const response = await fetch(
        `/api/backend/admin/payment-gateways${path}`,
        {
          method: editing ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name,
            param: JSON.stringify(param),
            status: form.status,
          }),
        },
      );
      const payload =
        (await response.json()) as AdminPaymentGatewayMutationResponse & {
          message?: string;
        };
      if (!response.ok) {
        throw new Error(
          payload.message ?? "Payment gateway could not be saved.",
        );
      }
      setDialogOpen(false);
      setIsError(false);
      setMessage(
        editing ? "Payment gateway updated." : "Payment gateway created.",
      );
      await load(false);
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Payment gateway could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  const changeTrashState = async (
    item: AdminPaymentGateway,
    restore: boolean,
  ) => {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(
        restore
          ? `/api/backend/admin/payment-gateways/restore/${item.id}`
          : `/api/backend/admin/payment-gateways/${item.id}`,
        { method: restore ? "POST" : "DELETE" },
      );
      const payload = (await response.json()) as { message?: string };
      if (!response.ok) {
        throw new Error(
          payload.message ?? "Payment gateway could not be updated.",
        );
      }
      setPendingDelete(null);
      setIsError(false);
      setMessage(
        restore
          ? "Payment gateway restored and activated."
          : "Payment gateway moved to trash.",
      );
      await load(false);
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Payment gateway could not be updated.",
      );
    } finally {
      setSaving(false);
    }
  };

  const clearFilters = () => {
    setSearchDraft("");
    setSearch("");
    setStatus("");
    setTrashed(false);
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Billing configuration"
        title="Payment Gateways"
        description="Create, edit, activate, archive, and restore gateway definitions with dynamic configuration variables."
        icon={Landmark}
        action={
          permissions.add ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white hover:bg-[#6d52f5]"
            >
              <Plus className="size-4" /> Create gateway
            </button>
          ) : null
        }
      />

      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setSearch(searchDraft.trim());
          }}
          className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_160px_150px_auto_auto]"
        >
          <label className="relative">
            <span className="sr-only">Search payment gateways</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              className="filter-control pl-9"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="Search gateway name…"
            />
          </label>
          <select
            aria-label="Filter payment gateway status"
            className="filter-control"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="1">Active</option>
            <option value="0">Inactive</option>
          </select>
          <label className="flex min-h-11 items-center gap-2 rounded-xl border border-[#dfe4e8] px-3 text-sm font-semibold">
            <input
              type="checkbox"
              checked={trashed}
              onChange={(event) => {
                setTrashed(event.target.checked);
                setPage(1);
              }}
            />
            Trash only
          </label>
          <button
            type="submit"
            className="rounded-xl bg-[#1d1f23] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Search
          </button>
          <button
            type="button"
            onClick={clearFilters}
            className="pagination-link"
          >
            Clear
          </button>
        </form>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <p className="text-[#72808c]">
            {total.toLocaleString()} {total === 1 ? "gateway" : "gateways"}
          </p>
          {message ? (
            <p
              role="status"
              className={`font-semibold ${isError ? "text-red-600" : "text-emerald-700"}`}
            >
              {message}
            </p>
          ) : null}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Variables</th>
                <th>Status</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="font-bold text-[#252d35]">{item.name}</td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {Object.keys(item.param).length ? (
                        Object.keys(item.param).map((key) => (
                          <code
                            key={`${item.id}-${key}`}
                            className="rounded-md bg-[#f0f2f4] px-2 py-1 text-[11px]"
                          >
                            {key}
                          </code>
                        ))
                      ) : (
                        <span className="text-sm text-[#9aa4ad]">
                          No variables
                        </span>
                      )}
                    </div>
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
                          disabled={saving}
                          onClick={() => void changeTrashState(item, true)}
                          className="rounded-lg border border-[#dfe4e8] p-2"
                          aria-label={`Restore ${item.name}`}
                        >
                          <RotateCcw className="size-4" />
                        </button>
                      ) : (
                        <>
                          {permissions.edit ? (
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              className="rounded-lg border border-[#dfe4e8] p-2"
                              aria-label={`Edit ${item.name}`}
                            >
                              <Pencil className="size-4" />
                            </button>
                          ) : null}
                          {permissions.delete ? (
                            <button
                              type="button"
                              onClick={() => setPendingDelete(item)}
                              className="rounded-lg border border-[#dfe4e8] p-2"
                              aria-label={`Delete ${item.name}`}
                            >
                              <Trash2 className="size-4 text-red-600" />
                            </button>
                          ) : null}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {loading ? (
          <p className="p-10 text-center text-sm text-[#7b8793]">
            Loading payment gateways…
          </p>
        ) : null}
        {!loading && items.length === 0 ? (
          <div className="empty-panel m-5">
            No payment gateways match the current filters.
          </div>
        ) : null}
        <div className="flex items-center justify-between border-t border-[#edf0f2] px-5 py-4">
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
      </section>

      {dialogOpen ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4"
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="gateway-dialog-title"
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#7b61ff]">
                  Gateway editor
                </p>
                <h2
                  id="gateway-dialog-title"
                  className="mt-1 text-2xl font-bold"
                >
                  {editing ? "Edit gateway" : "Create gateway"}
                </h2>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setDialogOpen(false)}
                className="rounded-lg border p-2"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            </div>
            <form onSubmit={save} className="mt-6 space-y-5">
              <label className="block space-y-1 text-sm font-semibold">
                Name
                <input
                  required
                  className="filter-control"
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder="PayPal"
                />
              </label>
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={form.status === 1}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      status: event.target.checked ? 1 : 0,
                    }))
                  }
                />{" "}
                Active
              </label>
              <section className="rounded-2xl border border-[#dfe4e8] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold">Variables</h3>
                    <p className="text-xs text-[#7b8793]">
                      Dynamic key/value pairs from the source form.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        variables: [...current.variables, emptyVariable()],
                      }))
                    }
                    className="pagination-link"
                  >
                    <Plus className="size-4" /> Add
                  </button>
                </div>
                <div className="mt-4 space-y-3">
                  {form.variables.map((variable, index) => (
                    <div
                      key={`variable-${index}`}
                      className="grid gap-3 rounded-xl bg-[#f7f8f9] p-3 sm:grid-cols-[1fr_1.5fr_auto]"
                    >
                      <input
                        aria-label={`Variable ${index + 1} key`}
                        className="filter-control"
                        value={variable.key}
                        onChange={(event) =>
                          updateVariable(index, { key: event.target.value })
                        }
                        placeholder="Key"
                      />
                      <input
                        aria-label={`Variable ${index + 1} value`}
                        className="filter-control"
                        value={variable.value}
                        onChange={(event) =>
                          updateVariable(index, { value: event.target.value })
                        }
                        placeholder="Value"
                      />
                      <button
                        type="button"
                        disabled={form.variables.length === 1}
                        onClick={() =>
                          setForm((current) => ({
                            ...current,
                            variables: current.variables.filter(
                              (_, itemIndex) => itemIndex !== index,
                            ),
                          }))
                        }
                        className="rounded-lg border bg-white p-2 disabled:opacity-40"
                        aria-label={`Remove variable ${index + 1}`}
                      >
                        <Trash2 className="size-4 text-red-600" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
              {message ? (
                <p
                  role="alert"
                  className={`text-sm font-semibold ${isError ? "text-red-600" : "text-emerald-700"}`}
                >
                  {message}
                </p>
              ) : null}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={saving}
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
                  {saving
                    ? "Saving…"
                    : editing
                      ? "Update gateway"
                      : "Create gateway"}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {pendingDelete ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4"
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-gateway-title"
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.15em] text-red-600">
                  Confirm deletion
                </p>
                <h2
                  id="delete-gateway-title"
                  className="mt-1 text-xl font-bold"
                >
                  Move {pendingDelete.name} to trash?
                </h2>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setPendingDelete(null)}
                className="rounded-lg border p-2"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            </div>
            <p className="mt-4 text-sm leading-6 text-[#65727e]">
              The gateway becomes inactive and remains recoverable from the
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
                onClick={() => void changeTrashState(pendingDelete, false)}
                className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {saving ? "Moving…" : "Move to trash"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
