"use client";

import {
  CircleHelp,
  ListPlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type {
  AdminPermissions,
  AdminProfileQuestion,
  AdminProfileQuestionListResponse,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const emptyForm = {
  title: "",
  answers: [""],
  status: 0 as 0 | 1,
};

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  return Array.isArray(payload.message)
    ? payload.message.join(" ")
    : (payload.message ?? fallback);
};

export function AdminProfileQuestionsManager() {
  const [items, setItems] = useState<AdminProfileQuestion[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<AdminProfileQuestion | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<AdminProfileQuestion | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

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
        `/api/backend/admin/profile-questions/list?${query.toString()}`,
      );
      const payload = (await response.json()) as
        | AdminProfileQuestionListResponse
        | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "message" in payload && payload.message
            ? payload.message
            : "Panel questions could not be loaded.",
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
          : "Panel questions could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const clearFeedback = () => {
    setMessage("");
    setIsError(false);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    clearFeedback();
    setDialogOpen(true);
  };

  const openEdit = (item: AdminProfileQuestion) => {
    setEditing(item);
    setForm({
      title: item.title,
      answers: item.answers.length
        ? item.answers.map(({ answer_text }) => answer_text)
        : [""],
      status: item.status,
    });
    clearFeedback();
    setDialogOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const answers = form.answers.map((answer) => answer.trim()).filter(Boolean);
    const body = {
      title: form.title.trim(),
      answers,
      status: form.status,
    };
    if (!body.title || !answers.length) {
      setIsError(true);
      setMessage("Question title and at least one answer are required.");
      return;
    }
    setSaving(true);
    clearFeedback();
    try {
      const response = await fetch(
        editing
          ? `/api/backend/admin/profile-questions/${editing.id}/update`
          : "/api/backend/admin/profile-questions/store",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Panel question could not be saved."),
        );
      }
      const wasEditing = Boolean(editing);
      setDialogOpen(false);
      setEditing(null);
      if (!wasEditing && page !== 1) setPage(1);
      else await load();
      setMessage(
        wasEditing ? "Panel question updated." : "Panel question created.",
      );
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Panel question could not be saved.",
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
        `/api/backend/admin/profile-questions/${pendingDelete.id}/delete`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Panel question could not be deleted."),
        );
      }
      setPendingDelete(null);
      if (items.length === 1 && page > 1) setPage((value) => value - 1);
      else await load();
      setMessage("Panel question deleted.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Panel question could not be deleted.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Profile onboarding"
        title="Panel questions"
        description="Manage profile questions and their ordered answer choices for guided HeyHomex onboarding panels."
        icon={CircleHelp}
        action={
          permissions.add ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white"
            >
              <Plus className="size-4" /> Create question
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
          className="flex flex-col gap-3 sm:flex-row"
        >
          <label className="relative flex-1">
            <span className="sr-only">Search panel questions</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="Search a question or answer…"
            />
          </label>
          <button
            type="submit"
            className="rounded-xl bg-[#1d1f23] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Search
          </button>
        </form>
        {message ? (
          <p
            role={isError ? "alert" : "status"}
            className={`mt-3 text-sm ${isError ? "text-red-600" : "text-[#5b6670]"}`}
          >
            {message}
          </p>
        ) : null}
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[860px]">
            <thead>
              <tr>
                <th>#</th>
                <th>Title</th>
                <th>Answers</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={item.id}>
                  <td className="text-[#7b8793]">
                    {(page - 1) * 10 + index + 1}
                  </td>
                  <td className="max-w-sm whitespace-normal font-bold">
                    {item.title}
                  </td>
                  <td>
                    <ul className="space-y-1.5">
                      {item.answers.map((answer) => (
                        <li
                          key={answer.id}
                          className="flex items-start gap-2 text-sm text-[#5b6670]"
                        >
                          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[#7b61ff]" />
                          {answer.answer_text}
                        </li>
                      ))}
                    </ul>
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
                      {permissions.edit ? (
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
                          onClick={() => setPendingDelete(item)}
                          className="icon-action text-red-600"
                          aria-label={`Delete ${item.title}`}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && !items.length ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#7b8793]">
                    No panel questions match the current search.
                  </td>
                </tr>
              ) : null}
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#7b8793]">
                    Loading panel questions…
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
      </section>

      {dialogOpen ? (
        <QuestionDialog
          editing={editing}
          form={form}
          setForm={setForm}
          saving={saving}
          onClose={() => setDialogOpen(false)}
          onSubmit={save}
        />
      ) : null}

      {pendingDelete ? (
        <div
          className="fixed inset-0 z-[75] grid place-items-center bg-black/45 p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="panel-question-delete-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">Confirm deletion</p>
            <h2
              id="panel-question-delete-title"
              className="mt-1 text-2xl font-bold"
            >
              Delete this panel question?
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#66727d]">
              {pendingDelete.title}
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
                {saving ? "Deleting…" : "Delete question"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function QuestionDialog({
  editing,
  form,
  setForm,
  saving,
  onClose,
  onSubmit,
}: {
  editing: AdminProfileQuestion | null;
  form: typeof emptyForm;
  setForm: React.Dispatch<React.SetStateAction<typeof emptyForm>>;
  saving: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent) => Promise<void>;
}) {
  const updateAnswer = (index: number, value: string) =>
    setForm((current) => ({
      ...current,
      answers: current.answers.map((answer, answerIndex) =>
        answerIndex === index ? value : answer,
      ),
    }));

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="panel-question-dialog-title"
    >
      <form
        onSubmit={(event) => void onSubmit(event)}
        className="my-auto w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="section-eyebrow">Guided onboarding</p>
            <h2 id="panel-question-dialog-title" className="mt-1 text-2xl font-bold">
              {editing ? "Edit panel question" : "Create panel question"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="icon-action"
            aria-label="Close panel-question dialog"
          >
            <X className="size-5" />
          </button>
        </div>
        <label className="mt-6 block text-sm font-semibold">
          Title
          <input
            autoFocus
            value={form.title}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                title: event.target.value,
              }))
            }
            className="filter-control mt-2"
            placeholder="Enter question title"
            maxLength={300}
            required
          />
        </label>
        <div className="mt-5 rounded-2xl border border-[#dfe4e8] p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold">Answers</p>
              <p className="mt-1 text-xs text-[#7b8793]">
                Answer order is saved exactly as shown.
              </p>
            </div>
            <button
              type="button"
              disabled={form.answers.length >= 20}
              onClick={() =>
                setForm((current) => ({
                  ...current,
                  answers: [...current.answers, ""],
                }))
              }
              className="inline-flex items-center gap-2 rounded-xl border border-[#dfe4e8] px-3 py-2 text-xs font-bold disabled:opacity-40"
            >
              <ListPlus className="size-4" /> Add answer
            </button>
          </div>
          <div className="mt-4 space-y-3">
            {form.answers.map((answer, index) => (
              <div key={index} className="flex items-center gap-2">
                <label className="flex-1 text-xs font-semibold text-[#66727d]">
                  Answer {index + 1}
                  <input
                    value={answer}
                    onChange={(event) => updateAnswer(index, event.target.value)}
                    className="filter-control mt-1"
                    placeholder={`Answer ${index + 1}`}
                    maxLength={300}
                  />
                </label>
                <button
                  type="button"
                  disabled={form.answers.length === 1}
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      answers: current.answers.filter(
                        (_, answerIndex) => answerIndex !== index,
                      ),
                    }))
                  }
                  className="icon-action mt-5 text-red-600 disabled:opacity-30"
                  aria-label={`Remove answer ${index + 1}`}
                >
                  <X className="size-4" />
                </button>
              </div>
            ))}
          </div>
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
              Show this question in onboarding panels.
            </span>
          </span>
        </label>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="pagination-link">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save question"}
          </button>
        </div>
      </form>
    </div>
  );
}
