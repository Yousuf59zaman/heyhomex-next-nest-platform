"use client";

import { Eye, MessageSquareText, Search, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type {
  AdminFeedback,
  AdminFeedbackListResponse,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));

export function AdminFeedbackManager() {
  const [items, setItems] = useState<AdminFeedback[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<AdminFeedback | null>(null);
  const [lightbox, setLightbox] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const query = new URLSearchParams({
        page: String(page),
        length: "10",
      });
      if (search) query.set("search", search);
      const response = await fetch(
        `/api/backend/admin/feedback/list?${query.toString()}`,
        { cache: "no-store" },
      );
      const payload = (await response.json()) as
        | AdminFeedbackListResponse
        | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "message" in payload && payload.message
            ? payload.message
            : "Feedback could not be loaded.",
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
          : "Feedback could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Voice of customer"
        title="Feedback"
        description="Search customer messages, inspect attached context, and review full feedback details."
        icon={MessageSquareText}
      />

      <section className="rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setSearch(searchDraft.trim());
          }}
          className="grid gap-3 sm:grid-cols-[minmax(220px,1fr)_auto]"
        >
          <label className="relative">
            <span className="sr-only">Search feedback</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="Name, email, subject, or message…"
            />
          </label>
          <button
            type="submit"
            className="rounded-xl bg-[#1d1f23] px-5 py-3 text-sm font-semibold text-white"
          >
            Search
          </button>
        </form>
        <p className="mt-3 text-xs text-[#7b8793]">Total: {total}</p>
        {message ? (
          <p role="alert" className="mt-2 text-sm text-red-600">
            {message}
          </p>
        ) : null}
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[1080px]">
            <thead>
              <tr>
                <th>SL</th>
                <th>Name</th>
                <th>Email</th>
                <th>Subject</th>
                <th>Message</th>
                <th>Images</th>
                <th>Date</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={item.id}>
                  <td>{(page - 1) * 10 + index + 1}</td>
                  <td className="font-bold">{item.name}</td>
                  <td>{item.email}</td>
                  <td className="max-w-56 whitespace-normal">{item.subject}</td>
                  <td className="max-w-sm whitespace-normal">
                    <p className="line-clamp-2 text-sm leading-6 text-[#5b6670]">
                      {item.message}
                    </p>
                  </td>
                  <td>
                    {item.images.length ? (
                      <button
                        type="button"
                        onClick={() => setSelected(item)}
                        className="relative block"
                        aria-label={`View ${item.images.length} images from ${item.name}`}
                      >
                        <div
                          role="img"
                          aria-label={`${item.name} feedback thumbnail`}
                          className="size-12 rounded-lg border border-[#dfe4e8] bg-cover bg-center"
                          style={{
                            backgroundImage: `url(${JSON.stringify(item.images[0].url)})`,
                          }}
                        />
                        {item.images.length > 1 ? (
                          <span className="absolute -right-2 -top-2 grid size-5 place-items-center rounded-full bg-[#7b61ff] text-[10px] font-bold text-white">
                            +{item.images.length - 1}
                          </span>
                        ) : null}
                      </button>
                    ) : (
                      <span className="text-[#96a0a9]">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-xs text-[#66727d]">
                    {formatDate(item.created_at)}
                  </td>
                  <td>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setSelected(item)}
                        className="icon-action"
                        aria-label={`View feedback from ${item.name}`}
                      >
                        <Eye className="size-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && !items.length ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#7b8793]">
                    No feedback found.
                  </td>
                </tr>
              ) : null}
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#7b8793]">
                    Loading feedback…
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-[#edf0f2] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-[#7b8793]">
            {total} total · Page {page} of {Math.max(lastPage, 1)}
          </span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} className="pagination-link disabled:opacity-40">Previous</button>
            <button type="button" disabled={page >= lastPage || loading} onClick={() => setPage((value) => value + 1)} className="pagination-link disabled:opacity-40">Next</button>
          </div>
        </div>
      </section>

      {selected ? (
        <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/45 p-4" role="dialog" aria-modal="true" aria-labelledby="feedback-detail-title">
          <section className="my-auto w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div><p className="section-eyebrow">Customer message</p><h2 id="feedback-detail-title" className="mt-1 text-2xl font-bold">Feedback Detail</h2></div>
              <button type="button" onClick={() => setSelected(null)} className="icon-action" aria-label="Close feedback detail"><X className="size-5" /></button>
            </div>
            <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-[100px_1fr]">
              <dt className="font-bold">Name</dt><dd>{selected.name}</dd>
              <dt className="font-bold">Email</dt><dd>{selected.email}</dd>
              <dt className="font-bold">Subject</dt><dd>{selected.subject}</dd>
              <dt className="font-bold">Date</dt><dd>{formatDate(selected.created_at)}</dd>
            </dl>
            <div className="mt-5"><p className="text-sm font-bold">Message</p><p className="mt-2 whitespace-pre-wrap rounded-xl bg-[#f7f8fa] p-4 text-sm leading-6 text-[#5b6670]">{selected.message}</p></div>
            {selected.images.length ? (
              <div className="mt-5"><p className="text-sm font-bold">Images ({selected.images.length})</p><div className="mt-3 flex flex-wrap gap-3">{selected.images.map((item, index) => (
                <button key={item.id} type="button" onClick={() => setLightbox(item.url)} aria-label={`Open feedback image ${index + 1}`}>
                  <div role="img" aria-label={`Feedback image ${index + 1}`} className="size-24 rounded-xl border border-[#dfe4e8] bg-cover bg-center" style={{ backgroundImage: `url(${JSON.stringify(item.url)})` }} />
                </button>
              ))}</div></div>
            ) : null}
          </section>
        </div>
      ) : null}

      {lightbox ? (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-label="Feedback image lightbox">
          <button type="button" onClick={() => setLightbox("")} className="absolute right-5 top-5 grid size-11 place-items-center rounded-full bg-white text-[#1d1f23]" aria-label="Close image lightbox"><X className="size-5" /></button>
          <div role="img" aria-label="Expanded feedback image" className="h-[80vh] w-[90vw] max-w-5xl bg-contain bg-center bg-no-repeat" style={{ backgroundImage: `url(${JSON.stringify(lightbox)})` }} />
        </div>
      ) : null}
    </div>
  );
}
