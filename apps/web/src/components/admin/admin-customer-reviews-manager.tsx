"use client";

import {
  MessageSquareQuote,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type {
  AdminCustomerReview,
  AdminCustomerReviewListResponse,
  AdminPermissions,
  AdminPlan,
  AdminPlanListResponse,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const emptyForm = {
  plan_id: "",
  name: "",
  rating: "5",
  review: "",
};

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  if (Array.isArray(payload.message)) return payload.message.join(" ");
  return payload.message ?? fallback;
};

export function AdminCustomerReviewsManager() {
  const [items, setItems] = useState<AdminCustomerReview[]>([]);
  const [plans, setPlans] = useState<Pick<AdminPlan, "id" | "name">[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] = useState<AdminCustomerReview | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<AdminCustomerReview | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const response = await fetch("/api/backend/admin/customer-reviews/all", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          paginate: true,
          page,
          length: 10,
          search,
          trashed: trashed ? "only" : "",
        }),
      });
      const payload = (await response.json()) as
        | AdminCustomerReviewListResponse
        | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "message" in payload && payload.message
            ? payload.message
            : "Customer reviews could not be loaded.",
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
          : "Customer reviews could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, trashed]);

  const loadPlans = useCallback(async () => {
    try {
      const response = await fetch("/api/backend/admin/plans/all", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ page: 1, length: 100, trashed: "" }),
      });
      const payload = (await response.json()) as AdminPlanListResponse & {
        message?: string;
      };
      if (!response.ok) {
        throw new Error(payload.message ?? "Plans could not be loaded.");
      }
      setPlans(
        payload.data.data.map(({ id, name }) => ({
          id,
          name,
        })),
      );
    } catch (error) {
      setPlans([]);
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Plans could not be loaded.",
      );
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void Promise.all([load(), loadPlans()]);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load, loadPlans]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm, plan_id: plans[0]?.id ?? "" });
    setMessage("");
    setIsError(false);
    setDialogOpen(true);
  };

  const openEdit = (item: AdminCustomerReview) => {
    setEditing(item);
    setForm({
      plan_id: item.plan_id,
      name: item.name,
      rating: String(item.rating),
      review: item.review,
    });
    setMessage("");
    setIsError(false);
    setDialogOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const body = {
      plan_id: form.plan_id,
      name: form.name.trim(),
      rating: Number(form.rating),
      review: form.review.trim(),
    };
    if (
      !body.plan_id ||
      !body.name ||
      !body.review ||
      !Number.isInteger(body.rating) ||
      body.rating < 1 ||
      body.rating > 5
    ) {
      setIsError(true);
      setMessage("Plan, customer name, a 1–5 rating, and review are required.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/backend/admin/customer-reviews${editing ? `/${editing.id}` : ""}`,
        {
          method: editing ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Customer review could not be saved."),
        );
      }
      const wasEditing = Boolean(editing);
      setDialogOpen(false);
      setEditing(null);
      setIsError(false);
      if (!wasEditing && page !== 1) setPage(1);
      else await load();
      setMessage(
        wasEditing ? "Customer review updated." : "Customer review created.",
      );
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Customer review could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  const restore = async (item: AdminCustomerReview) => {
    setMessage("");
    try {
      const response = await fetch(
        `/api/backend/admin/customer-reviews/restore/${item.id}`,
        { method: "POST" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Customer review could not be restored."),
        );
      }
      if (items.length === 1 && page > 1) setPage((value) => value - 1);
      else await load();
      setIsError(false);
      setMessage("Customer review restored.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Customer review could not be restored.",
      );
    }
  };

  const remove = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/backend/admin/customer-reviews/${pendingDelete.id}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Customer review could not be deleted."),
        );
      }
      setPendingDelete(null);
      if (items.length === 1 && page > 1) setPage((value) => value - 1);
      else await load();
      setIsError(false);
      setMessage("Customer review moved to trash.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Customer review could not be deleted.",
      );
    } finally {
      setDeleting(false);
    }
  };

  const clearFeedback = () => {
    setMessage("");
    setIsError(false);
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Plan content"
        title="Customer reviews"
        description="Manage source-compatible customer testimonials and connect each review to its pricing plan."
        icon={MessageSquareQuote}
        action={
          permissions.add && !trashed ? (
            <button
              type="button"
              onClick={openCreate}
              disabled={!plans.length}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white hover:bg-[#6d52f5] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="size-4" /> Add customer review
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
          className="grid gap-3 md:grid-cols-[minmax(260px,1fr)_160px_auto]"
        >
          <label className="relative">
            <span className="sr-only">Search customer reviews</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="Search customer, review, or plan…"
            />
          </label>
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
          <table className="data-table min-w-[900px]">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Plan</th>
                <th>Rating</th>
                <th>Review</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="font-bold">{item.name}</td>
                  <td>{item.plan.name}</td>
                  <td>
                    <span
                      className="inline-flex gap-0.5 text-amber-500"
                      aria-label={`${item.rating} out of 5 stars`}
                    >
                      {Array.from({ length: 5 }, (_, index) => (
                        <Star
                          key={index}
                          className="size-4"
                          fill={index < item.rating ? "currentColor" : "none"}
                        />
                      ))}
                    </span>
                  </td>
                  <td className="max-w-md whitespace-normal leading-6 text-[#5b6670]">
                    {item.review}
                  </td>
                  <td>
                    <div className="flex justify-end gap-2">
                      {trashed ? (
                        <button
                          type="button"
                          onClick={() => void restore(item)}
                          className="icon-action"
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
                              aria-label={`Move ${item.name} to trash`}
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
                    No customer reviews found.
                  </td>
                </tr>
              ) : null}
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#7b8793]">
                    Loading customer reviews…
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-[#edf0f2] px-4 py-4 text-sm text-[#66727d] sm:flex-row sm:items-center sm:justify-between">
          <span>{total} customer reviews</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => {
                clearFeedback();
                setPage((value) => value - 1);
              }}
              className="pagination-link disabled:opacity-40"
            >
              Previous
            </button>
            <span>
              Page {page} of {Math.max(lastPage, 1)}
            </span>
            <button
              type="button"
              disabled={page >= lastPage}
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
      </section>

      {dialogOpen ? (
        <div
          className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customer-review-dialog-title"
        >
          <form
            onSubmit={(event) => void save(event)}
            className="my-auto w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="section-eyebrow">Plan testimonial</p>
                <h2
                  id="customer-review-dialog-title"
                  className="mt-1 text-2xl font-bold"
                >
                  {editing ? "Edit customer review" : "Add customer review"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDialogOpen(false)}
                className="icon-action"
                aria-label="Close dialog"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold">
                Plan
                <select
                  value={form.plan_id}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      plan_id: event.target.value,
                    }))
                  }
                  className="filter-control mt-2"
                  required
                >
                  <option value="">Select a plan</option>
                  {plans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold">
                Rating
                <select
                  value={form.rating}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      rating: event.target.value,
                    }))
                  }
                  className="filter-control mt-2"
                  required
                >
                  {[5, 4, 3, 2, 1].map((rating) => (
                    <option key={rating} value={rating}>
                      {rating} {rating === 1 ? "star" : "stars"}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold sm:col-span-2">
                Customer name
                <input
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  className="filter-control mt-2"
                  maxLength={120}
                  placeholder="Customer name"
                  required
                />
              </label>
              <label className="block text-sm font-semibold sm:col-span-2">
                Review
                <textarea
                  value={form.review}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      review: event.target.value,
                    }))
                  }
                  className="filter-control mt-2 min-h-32 resize-y py-3"
                  maxLength={3000}
                  placeholder="Describe the customer's experience"
                  required
                />
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-2">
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
                {saving ? "Saving…" : editing ? "Save changes" : "Add review"}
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
          aria-labelledby="customer-review-delete-title"
          aria-describedby="customer-review-delete-description"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">Confirm deletion</p>
            <h2
              id="customer-review-delete-title"
              className="mt-1 text-2xl font-bold"
            >
              Move {pendingDelete.name}&apos;s review to trash?
            </h2>
            <p
              id="customer-review-delete-description"
              className="mt-3 text-sm leading-6 text-[#66727d]"
            >
              The testimonial will be hidden from active lists and can be
              restored from the trash filter.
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
