"use client";

import {
  CircleDollarSign,
  ExternalLink,
  FileDown,
  ReceiptText,
  Search,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type { AdminPayment, AdminPaymentListResponse } from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

const badgeClass: Record<AdminPayment["status"], string> = {
  paid: "bg-emerald-50 text-emerald-700",
  pending: "bg-amber-50 text-amber-800",
  failed: "bg-red-50 text-red-700",
  refunded: "bg-violet-50 text-violet-700",
};

const safeExternalUrl = (value: string | null) =>
  value && /^https?:\/\//i.test(value) ? value : null;

export function AdminPaymentsManager() {
  const [items, setItems] = useState<AdminPayment[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    setMessage("");
    const query = new URLSearchParams({
      page: String(page),
      length: "10",
    });
    if (search) query.set("search", search);
    try {
      const response = await fetch(`/api/backend/admin/payments/list?${query}`);
      const payload = (await response.json()) as AdminPaymentListResponse & {
        message?: string;
      };
      if (!response.ok) {
        throw new Error(payload.message ?? "Payments could not be loaded.");
      }
      setItems(payload.data.data);
      setLastPage(payload.data.meta.last_page);
      setTotal(payload.data.meta.total);
    } catch (error) {
      setItems([]);
      setMessage(
        error instanceof Error
          ? error.message
          : "Payments could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const summary = useMemo(
    () => ({
      paid: items.filter((item) => item.status === "paid").length,
      refunded: items.filter((item) => item.status === "refunded").length,
      volume: items.reduce((sum, item) => sum + item.amount, 0),
    }),
    [items],
  );

  const applySearch = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Billing operations"
        title="Payments"
        description="Review payment records, source invoice metadata, status, customer identity, and hosted invoice links."
        icon={ReceiptText}
      />

      <section className="grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-[#dfe4e8] bg-white p-5 shadow-sm">
          <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
            <CircleDollarSign className="size-5" />
          </span>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.14em] text-[#7b8793]">
            Paid on page
          </p>
          <p className="mt-1 text-3xl font-bold">{summary.paid}</p>
        </article>
        <article className="rounded-2xl border border-[#dfe4e8] bg-white p-5 shadow-sm">
          <span className="grid size-10 place-items-center rounded-xl bg-violet-50 text-violet-700">
            <ReceiptText className="size-5" />
          </span>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.14em] text-[#7b8793]">
            Refunded on page
          </p>
          <p className="mt-1 text-3xl font-bold">{summary.refunded}</p>
        </article>
        <article className="rounded-2xl border border-[#dfe4e8] bg-white p-5 shadow-sm">
          <span className="grid size-10 place-items-center rounded-xl bg-[#f0edff] text-[#654ae2]">
            <CircleDollarSign className="size-5" />
          </span>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.14em] text-[#7b8793]">
            Page volume
          </p>
          <p className="mt-1 text-3xl font-bold">
            ${summary.volume.toFixed(2)}
          </p>
        </article>
      </section>

      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <form
          onSubmit={applySearch}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <label className="relative flex-1">
            <span className="sr-only">Search payments</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              className="filter-control pl-9"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="Search user, email, payment or invoice…"
            />
          </label>
          <button
            type="submit"
            className="rounded-xl bg-[#1d1f23] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Search
          </button>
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
        </form>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <p className="text-[#72808c]">
            {total.toLocaleString()} {total === 1 ? "payment" : "payments"}
          </p>
          {message ? (
            <p role="status" className="font-semibold text-red-600">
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
                <th>ID</th>
                <th>User</th>
                <th>Invoice Number</th>
                <th>Amount</th>
                <th>Currency</th>
                <th>Status</th>
                <th>Payment Date</th>
                <th>Invoice</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const invoice = item.stripe_invoice_details;
                const pdfUrl = safeExternalUrl(invoice?.invoice_pdf ?? null);
                const hostedUrl = safeExternalUrl(
                  invoice?.hosted_invoice_url ?? null,
                );
                return (
                  <tr key={item.id}>
                    <td>
                      <code
                        className="block max-w-36 truncate text-[11px]"
                        title={item.id}
                      >
                        {item.id}
                      </code>
                    </td>
                    <td>
                      <span className="font-bold text-[#252d35]">
                        {item.user.name}
                      </span>
                      <span className="block text-[11px] text-[#7b8793]">
                        User #{item.user_id}
                      </span>
                      <span className="block text-xs text-[#7b8793]">
                        {invoice?.customer_email ?? item.user.email}
                      </span>
                    </td>
                    <td className="font-semibold">
                      {invoice?.invoice_number ?? "N/A"}
                    </td>
                    <td className="font-bold">${item.amount.toFixed(2)}</td>
                    <td className="uppercase">{item.currency}</td>
                    <td>
                      <span
                        className={`status-badge ${badgeClass[item.status]}`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap text-sm">
                      {new Date(
                        invoice?.created ?? item.created_at,
                      ).toLocaleString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td>
                      <div className="flex gap-2">
                        {pdfUrl ? (
                          <a
                            href={pdfUrl}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="rounded-lg border border-[#dfe4e8] p-2 text-blue-700"
                            title="Download invoice PDF"
                            aria-label={`Download invoice ${invoice?.invoice_number ?? item.id}`}
                          >
                            <FileDown className="size-4" />
                          </a>
                        ) : null}
                        {hostedUrl ? (
                          <a
                            href={hostedUrl}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="rounded-lg border border-[#dfe4e8] p-2 text-emerald-700"
                            title="View hosted invoice"
                            aria-label={`View invoice ${invoice?.invoice_number ?? item.id}`}
                          >
                            <ExternalLink className="size-4" />
                          </a>
                        ) : null}
                        {!pdfUrl && !hostedUrl ? (
                          <span className="text-sm text-[#9aa4ad]">N/A</span>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {loading ? (
          <p className="p-10 text-center text-sm text-[#7b8793]">
            Loading payments…
          </p>
        ) : null}
        {!loading && items.length === 0 ? (
          <div className="empty-panel m-5">No payments found.</div>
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
    </div>
  );
}
