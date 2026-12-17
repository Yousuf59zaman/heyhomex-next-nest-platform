"use client";

import {
  Check,
  Layers3,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type {
  AdminPermissions,
  AdminPlan,
  AdminPlanFeature,
  AdminPlanListResponse,
  AdminPlanMutationResponse,
  AdminPlanPrice,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

type PlanFeatureForm = Omit<AdminPlanFeature, "id">;
type PlanPriceForm = Omit<AdminPlanPrice, "id">;
type PlanForm = Omit<AdminPlan, "id" | "features" | "prices"> & {
  features: PlanFeatureForm[];
  prices: PlanPriceForm[];
};

const emptyFeature = (): PlanFeatureForm => ({
  feature: "",
  description: "",
  is_included: 1,
});

const emptyPrice = (): PlanPriceForm => ({
  billing_cycle: "monthly",
  price: 1,
  discount: 0,
  final_price: 1,
});

const emptyForm = (): PlanForm => ({
  slug: "",
  name: "",
  description: "",
  status: 1,
  features: [emptyFeature()],
  prices: [emptyPrice()],
});

export function AdminPlansManager() {
  const [items, setItems] = useState<AdminPlan[]>([]);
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
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminPlan | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminPlan | null>(null);
  const [form, setForm] = useState<PlanForm>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const load = useCallback(
    async (clearMessage = true) => {
      await Promise.resolve();
      setLoading(true);
      if (clearMessage) setMessage("");
      const body: Record<string, unknown> = {
        paginate: true,
        page,
        length: 10,
        search,
        status: status ? Number(status) : "",
        trashed: trashed ? "only" : "",
      };
      try {
        const response = await fetch("/api/backend/admin/plans/all", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        const payload = (await response.json()) as AdminPlanListResponse & {
          message?: string;
        };
        if (!response.ok) {
          throw new Error(payload.message ?? "Plans could not be loaded.");
        }
        setItems(payload.data.data);
        setLastPage(payload.data.meta.last_page);
        setTotal(payload.data.meta.total);
        setPermissions(payload.data.permissions);
      } catch (error) {
        setItems([]);
        setIsError(true);
        setMessage(
          error instanceof Error ? error.message : "Plans could not be loaded.",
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

  const openEdit = (item: AdminPlan) => {
    setEditing(item);
    setForm({
      slug: item.slug,
      name: item.name,
      description: item.description,
      status: item.status,
      features: item.features.map(({ feature, description, is_included }) => ({
        feature,
        description,
        is_included,
      })),
      prices: item.prices.map(
        ({ billing_cycle, price, discount, final_price }) => ({
          billing_cycle,
          price,
          discount,
          final_price,
        }),
      ),
    });
    setMessage("");
    setDialogOpen(true);
  };

  const updateFeature = (index: number, changes: Partial<PlanFeatureForm>) => {
    setForm((current) => ({
      ...current,
      features: current.features.map((feature, featureIndex) =>
        featureIndex === index ? { ...feature, ...changes } : feature,
      ),
    }));
  };

  const updatePrice = (index: number, changes: Partial<PlanPriceForm>) => {
    setForm((current) => ({
      ...current,
      prices: current.prices.map((price, priceIndex) =>
        priceIndex === index ? { ...price, ...changes } : price,
      ),
    }));
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const slug = form.slug.trim();
    const name = form.name.trim();
    const description = form.description.trim();
    const features = form.features.map((feature) => ({
      ...feature,
      feature: feature.feature.trim(),
      description: feature.description.trim(),
    }));
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      setIsError(true);
      return setMessage(
        "Slug must use lowercase letters, numbers, and single hyphens.",
      );
    }
    if (!name || !description) {
      setIsError(true);
      return setMessage("Name and description are required.");
    }
    if (
      !features.length ||
      features.some((feature) => !feature.feature || !feature.description)
    ) {
      setIsError(true);
      return setMessage("Add at least one complete feature.");
    }
    if (!form.prices.length) {
      setIsError(true);
      return setMessage("Add at least one monthly or yearly price.");
    }
    if (
      form.prices.some(
        (price) =>
          price.price <= 0 ||
          price.discount < 0 ||
          price.final_price <= 0 ||
          price.discount > price.price ||
          price.final_price > price.price,
      )
    ) {
      setIsError(true);
      return setMessage(
        "Prices must be positive; discount and final price cannot exceed price.",
      );
    }
    setSaving(true);
    setMessage("");
    try {
      const path = editing ? `/${editing.id}` : "";
      const response = await fetch(`/api/backend/admin/plans${path}`, {
        method: editing ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...form,
          slug,
          name,
          description,
          features,
        }),
      });
      const payload = (await response.json()) as AdminPlanMutationResponse & {
        message?: string;
      };
      if (!response.ok) {
        throw new Error(payload.message ?? "Plan could not be saved.");
      }
      setDialogOpen(false);
      setIsError(false);
      setMessage(editing ? "Plan updated." : "Plan created.");
      await load(false);
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Plan could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  const changeTrashState = async (item: AdminPlan, restore: boolean) => {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(
        restore
          ? `/api/backend/admin/plans/restore/${item.id}`
          : `/api/backend/admin/plans/${item.id}`,
        { method: restore ? "POST" : "DELETE" },
      );
      const payload = (await response.json()) as { message?: string };
      if (!response.ok) {
        throw new Error(payload.message ?? "Plan could not be updated.");
      }
      setPendingDelete(null);
      setIsError(false);
      setMessage(
        restore ? "Plan restored and activated." : "Plan moved to trash.",
      );
      await load(false);
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Plan could not be updated.",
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
        eyebrow="Billing CMS"
        title="Plans"
        description="Configure reusable plans with monthly or yearly pricing and feature-level inclusion rules."
        icon={Layers3}
        action={
          permissions.add ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white hover:bg-[#6d52f5]"
            >
              <Plus className="size-4" /> Create plan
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
            <span className="sr-only">Search plans</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              className="filter-control pl-9"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="Search name, slug or description…"
            />
          </label>
          <select
            aria-label="Filter plan status"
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
            {total.toLocaleString()} {total === 1 ? "plan" : "plans"}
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
                <th>Slug</th>
                <th>Features</th>
                <th>Prices</th>
                <th>Status</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <span className="font-bold text-[#252d35]">
                      {item.name}
                    </span>
                    <span className="block max-w-xs truncate text-xs text-[#7b8793]">
                      {item.description}
                    </span>
                  </td>
                  <td>
                    <code className="rounded-md bg-[#f0f2f4] px-2 py-1 text-xs">
                      {item.slug}
                    </code>
                  </td>
                  <td>{item.features.length}</td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {item.prices.map((price) => (
                        <span
                          key={`${item.id}-${price.billing_cycle}`}
                          className="status-badge bg-[#f0edff] text-[#654ae2]"
                        >
                          {price.billing_cycle} ${price.final_price.toFixed(2)}
                        </span>
                      ))}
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
            Loading plans…
          </p>
        ) : null}
        {!loading && items.length === 0 ? (
          <div className="empty-panel m-5">
            No plans match the current filters.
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
          className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-3"
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="plan-dialog-title"
            className="max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#7b61ff]">
                  Plan editor
                </p>
                <h2 id="plan-dialog-title" className="mt-1 text-2xl font-bold">
                  {editing ? "Edit plan" : "Create plan"}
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
            <form onSubmit={save} className="mt-6 space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="space-y-1 text-sm font-semibold">
                  Slug
                  <input
                    required
                    className="filter-control"
                    value={form.slug}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        slug: event.target.value,
                      }))
                    }
                    placeholder="homebuyer-essentials"
                  />
                </label>
                <label className="space-y-1 text-sm font-semibold">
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
                    placeholder="Homebuyer Essentials"
                  />
                </label>
                <label className="space-y-1 text-sm font-semibold md:col-span-2">
                  Description
                  <textarea
                    required
                    rows={3}
                    className="filter-control h-auto py-3"
                    value={form.description}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        description: event.target.value,
                      }))
                    }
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
              </div>

              <section className="rounded-2xl border border-[#dfe4e8] p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold">Features</h3>
                    <p className="text-xs text-[#7b8793]">
                      Add, edit, include, or remove feature records.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        features: [...current.features, emptyFeature()],
                      }))
                    }
                    className="pagination-link"
                  >
                    <Plus className="size-4" /> Add feature
                  </button>
                </div>
                <div className="mt-4 grid gap-3">
                  {form.features.map((feature, index) => (
                    <div
                      key={`feature-${index}`}
                      className="grid gap-3 rounded-xl bg-[#f7f8f9] p-3 md:grid-cols-[1fr_1.4fr_auto_auto]"
                    >
                      <input
                        aria-label={`Feature ${index + 1} name`}
                        className="filter-control"
                        value={feature.feature}
                        onChange={(event) =>
                          updateFeature(index, { feature: event.target.value })
                        }
                        placeholder="Feature name"
                      />
                      <input
                        aria-label={`Feature ${index + 1} description`}
                        className="filter-control"
                        value={feature.description}
                        onChange={(event) =>
                          updateFeature(index, {
                            description: event.target.value,
                          })
                        }
                        placeholder="Description"
                      />
                      <label className="flex items-center gap-2 text-xs font-semibold">
                        <input
                          type="checkbox"
                          checked={feature.is_included === 1}
                          onChange={(event) =>
                            updateFeature(index, {
                              is_included: event.target.checked ? 1 : 0,
                            })
                          }
                        />{" "}
                        Included
                      </label>
                      <button
                        type="button"
                        disabled={form.features.length === 1}
                        onClick={() =>
                          setForm((current) => ({
                            ...current,
                            features: current.features.filter(
                              (_, itemIndex) => itemIndex !== index,
                            ),
                          }))
                        }
                        className="rounded-lg border bg-white p-2 disabled:opacity-40"
                        aria-label={`Remove feature ${index + 1}`}
                      >
                        <Trash2 className="size-4 text-red-600" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-[#dfe4e8] p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold">Prices</h3>
                    <p className="text-xs text-[#7b8793]">
                      Monthly and yearly source billing cycles.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        prices: [...current.prices, emptyPrice()],
                      }))
                    }
                    className="pagination-link"
                  >
                    <Plus className="size-4" /> Add price
                  </button>
                </div>
                <div className="mt-4 grid gap-3">
                  {form.prices.map((price, index) => (
                    <div
                      key={`price-${index}`}
                      className="grid gap-3 rounded-xl bg-[#f7f8f9] p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto]"
                    >
                      <select
                        aria-label={`Price ${index + 1} billing cycle`}
                        className="filter-control"
                        value={price.billing_cycle}
                        onChange={(event) =>
                          updatePrice(index, {
                            billing_cycle: event.target
                              .value as PlanPriceForm["billing_cycle"],
                          })
                        }
                      >
                        <option value="monthly">Monthly</option>
                        <option value="yearly">Yearly</option>
                      </select>
                      <input
                        aria-label={`Price ${index + 1} amount`}
                        type="number"
                        min="0.01"
                        step="0.01"
                        className="filter-control"
                        value={price.price}
                        onChange={(event) =>
                          updatePrice(index, {
                            price: Number(event.target.value),
                          })
                        }
                      />
                      <input
                        aria-label={`Price ${index + 1} discount`}
                        type="number"
                        min="0"
                        step="0.01"
                        className="filter-control"
                        value={price.discount}
                        onChange={(event) =>
                          updatePrice(index, {
                            discount: Number(event.target.value),
                          })
                        }
                      />
                      <input
                        aria-label={`Price ${index + 1} final price`}
                        type="number"
                        min="0.01"
                        step="0.01"
                        className="filter-control"
                        value={price.final_price}
                        onChange={(event) =>
                          updatePrice(index, {
                            final_price: Number(event.target.value),
                          })
                        }
                      />
                      <button
                        type="button"
                        disabled={form.prices.length === 1}
                        onClick={() =>
                          setForm((current) => ({
                            ...current,
                            prices: current.prices.filter(
                              (_, itemIndex) => itemIndex !== index,
                            ),
                          }))
                        }
                        className="rounded-lg border bg-white p-2 disabled:opacity-40"
                        aria-label={`Remove price ${index + 1}`}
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
                  className="inline-flex items-center gap-2 rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                >
                  <Check className="size-4" />{" "}
                  {saving ? "Saving…" : editing ? "Update plan" : "Create plan"}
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
            aria-labelledby="delete-plan-title"
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.15em] text-red-600">
                  Confirm deletion
                </p>
                <h2 id="delete-plan-title" className="mt-1 text-xl font-bold">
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
              The plan becomes inactive and can be recovered from the trash
              filter.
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
