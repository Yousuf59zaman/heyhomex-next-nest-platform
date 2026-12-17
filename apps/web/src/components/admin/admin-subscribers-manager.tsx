"use client";

import { CalendarClock, MailCheck, Search, UsersRound } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  AdminEmailSubscriber,
  AdminEmailSubscriberListResponse,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

const formatDate = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-US", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      }).format(new Date(value))
    : "—";

export function AdminSubscribersManager() {
  const [items, setItems] = useState<AdminEmailSubscriber[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const response = await fetch("/api/backend/admin/subscribes/all", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          paginate: true,
          page,
          length: 10,
          search,
          status,
          trashed: "",
        }),
      });
      const payload = (await response.json()) as
        | AdminEmailSubscriberListResponse
        | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "message" in payload && payload.message
            ? payload.message
            : "Subscribers could not be loaded.",
        );
      }
      setItems(payload.data.data);
      setLastPage(payload.data.meta.last_page);
      setTotal(payload.data.meta.total);
      setMessage("");
    } catch (error) {
      setItems([]);
      setMessage(
        error instanceof Error
          ? error.message
          : "Subscribers could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const activeCount = useMemo(
    () => items.filter((item) => item.is_active === 1).length,
    [items],
  );
  const expiringCount = useMemo(
    () => items.filter((item) => Boolean(item.expires_at)).length,
    [items],
  );

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Audience lifecycle"
        title="Subscribers"
        description="Review subscriber email, enrollment date, access expiry, and active lifecycle status."
        icon={UsersRound}
      />

      <section className="grid gap-4 sm:grid-cols-3">
        <Metric icon={UsersRound} label="Filtered subscribers" value={total} />
        <Metric icon={MailCheck} label="Active on this page" value={activeCount} />
        <Metric icon={CalendarClock} label="With expiry dates" value={expiringCount} />
      </section>

      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setSearch(searchDraft.trim());
          }}
          className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_170px_auto]"
        >
          <label className="relative">
            <span className="sr-only">Search subscribers</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="Search subscriber email…"
            />
          </label>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="filter-control"
            aria-label="Filter subscribers by status"
          >
            <option value="">All status</option>
            <option value="1">Active</option>
            <option value="0">Inactive</option>
          </select>
          <button
            type="submit"
            className="rounded-xl bg-[#1d1f23] px-5 py-3 text-sm font-semibold text-white"
          >
            Search
          </button>
        </form>
        {message ? <p role="alert" className="mt-3 text-sm text-red-600">{message}</p> : null}
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[760px]">
            <thead>
              <tr>
                <th>Email</th>
                <th>Subscribed</th>
                <th>Expires</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="font-bold">{item.email}</td>
                  <td>{formatDate(item.subscribed_at)}</td>
                  <td>{formatDate(item.expires_at)}</td>
                  <td>
                    <span className={`status-badge ${item.is_active ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                      {item.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                </tr>
              ))}
              {!loading && !items.length ? (
                <tr><td colSpan={4} className="py-12 text-center text-[#7b8793]">No subscribers match the current filters.</td></tr>
              ) : null}
              {loading ? (
                <tr><td colSpan={4} className="py-12 text-center text-[#7b8793]">Loading subscribers…</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-[#edf0f2] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-[#7b8793]">{total} total · Page {page} of {Math.max(lastPage, 1)}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} className="pagination-link disabled:opacity-40">Previous</button>
            <button type="button" disabled={page >= lastPage || loading} onClick={() => setPage((value) => value + 1)} className="pagination-link disabled:opacity-40">Next</button>
          </div>
        </div>
      </section>
    </div>
  );
}

function Metric({ icon: Icon, label, value }: { icon: typeof UsersRound; label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-[#dfe4e8] bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-[#f0edff] text-[#6c50e8]"><Icon className="size-5" /></span>
        <div><p className="text-xs text-[#7b8793]">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p></div>
      </div>
    </div>
  );
}
