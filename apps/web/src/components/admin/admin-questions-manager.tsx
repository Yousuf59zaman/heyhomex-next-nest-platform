"use client";

import Link from "next/link";
import {
  ArrowRight,
  CircleHelp,
  ListOrdered,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type {
  AdminPermissions,
  AdminQuestionBank,
  AdminQuestionBankListResponse,
  AdminQuestionGroup,
  AdminQuestionGroupListResponse,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

type AnswerForm = {
  answerText: string;
  userTypeId: string;
  minimumAmount: string;
  maximumAmount: string;
  area: string;
};

type QuestionForm = {
  groupId: string;
  questionText: string;
  isActive: boolean;
  answers: AnswerForm[];
};

const noPermissions: AdminPermissions = {
  add: false,
  edit: false,
  delete: false,
};

const audienceOptions = [
  { id: "1", label: "Kama‘āina" },
  { id: "2", label: "Investor" },
  { id: "3", label: "Military" },
];

const emptyAnswer = (): AnswerForm => ({
  answerText: "",
  userTypeId: "1",
  minimumAmount: "",
  maximumAmount: "",
  area: "",
});

const emptyForm = (): QuestionForm => ({
  groupId: "",
  questionText: "",
  isActive: true,
  answers: [emptyAnswer()],
});

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  return Array.isArray(payload.message)
    ? payload.message.join(" ")
    : (payload.message ?? fallback);
};

const normalizedGroup = (group?: AdminQuestionGroup | null) =>
  group?.name.trim().toLowerCase() ?? "";

const money = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);

export function AdminQuestionsManager() {
  const [items, setItems] = useState<AdminQuestionBank[]>([]);
  const [groups, setGroups] = useState<AdminQuestionGroup[]>([]);
  const [permissions, setPermissions] =
    useState<AdminPermissions>(noPermissions);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [editing, setEditing] = useState<AdminQuestionBank | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminQuestionBank | null>(
    null,
  );
  const [assigning, setAssigning] = useState<AdminQuestionBank | null>(null);
  const [assignOrder, setAssignOrder] = useState("1");
  const [form, setForm] = useState<QuestionForm>(emptyForm);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const clearFeedback = () => {
    setMessage("");
    setIsError(false);
  };

  const loadGroups = useCallback(async () => {
    const query = new URLSearchParams({
      page: "1",
      length: "100",
      status: "1",
    });
    const response = await fetch(
      `/api/backend/admin/question-banks/group/list?${query.toString()}`,
    );
    const payload = (await response.json()) as
      AdminQuestionGroupListResponse | { message?: string };
    if (!response.ok || !("data" in payload)) {
      throw new Error(
        "message" in payload && payload.message
          ? payload.message
          : "Question groups could not be loaded.",
      );
    }
    setGroups(payload.data.data);
  }, []);

  const loadQuestions = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const query = new URLSearchParams({
        page: String(page),
        length: "10",
        trashed: trashed ? "only" : "",
      });
      if (search) query.set("search", search);
      if (status) query.set("status", status);
      const response = await fetch(
        `/api/backend/admin/question-banks/question/list?${query.toString()}`,
      );
      const payload = (await response.json()) as
        AdminQuestionBankListResponse | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "message" in payload && payload.message
            ? payload.message
            : "Questions could not be loaded.",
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
          : "Questions could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, status, trashed]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadGroups().catch((error: unknown) => {
        setIsError(true);
        setMessage(
          error instanceof Error
            ? error.message
            : "Question groups could not be loaded.",
        );
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadGroups]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadQuestions(), 0);
    return () => window.clearTimeout(timer);
  }, [loadQuestions]);

  const groupedItems = useMemo(() => {
    const grouped = new Map<string, AdminQuestionBank[]>();
    for (const item of items) {
      const name = item.question_group.name;
      grouped.set(name, [...(grouped.get(name) ?? []), item]);
    }
    return [...grouped.entries()];
  }, [items]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm(), groupId: groups[0]?.id ?? "" });
    clearFeedback();
    setDialogOpen(true);
  };

  const openEdit = (item: AdminQuestionBank) => {
    setEditing(item);
    setForm({
      groupId: item.question_group_id,
      questionText: item.question_text,
      isActive: item.is_active,
      answers: item.answers.map((answer) => ({
        answerText: answer.answer_text,
        userTypeId: String(answer.user_type_id ?? 1),
        minimumAmount:
          answer.minimum_amount === null ? "" : String(answer.minimum_amount),
        maximumAmount:
          answer.maximum_amount === null ? "" : String(answer.maximum_amount),
        area: answer.area ?? "",
      })),
    });
    clearFeedback();
    setDialogOpen(true);
  };

  const selectedGroup =
    groups.find(({ id }) => id === form.groupId) ??
    (editing
      ? ({
          id: editing.question_group.id,
          name: editing.question_group.name,
        } as AdminQuestionGroup)
      : null);

  const validate = () => {
    if (!form.groupId || !form.questionText.trim()) {
      return "Question group and question text are required.";
    }
    if (!form.answers.length || form.answers.length > 3) {
      return "Add between one and three answers.";
    }
    if (form.answers.some(({ answerText }) => !answerText.trim())) {
      return "Every answer needs answer text.";
    }
    const group = normalizedGroup(selectedGroup);
    if (
      group === "user-type" &&
      form.answers.some(({ userTypeId }) => !Number(userTypeId))
    ) {
      return "Choose one user type for every answer.";
    }
    if (group === "area" && form.answers.some(({ area }) => !area.trim())) {
      return "Every area answer needs an area value.";
    }
    if (group === "price-range") {
      for (const [index, answer] of form.answers.entries()) {
        if (answer.minimumAmount === "" || answer.maximumAmount === "") {
          return `Answer ${index + 1} needs a minimum and maximum amount.`;
        }
        if (Number(answer.minimumAmount) > Number(answer.maximumAmount)) {
          return `Answer ${index + 1} minimum cannot exceed its maximum.`;
        }
      }
    }
    return "";
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const validationMessage = validate();
    if (validationMessage) {
      setIsError(true);
      setMessage(validationMessage);
      return;
    }
    const group = normalizedGroup(selectedGroup);
    const body: Record<string, unknown> = {
      question_group_id: form.groupId,
      question_text: form.questionText.trim(),
      is_active: form.isActive ? 1 : 0,
      answers: form.answers.map(({ answerText }) => answerText.trim()),
    };
    if (group === "user-type") {
      body.user_type_id = form.answers.map(({ userTypeId }) =>
        Number(userTypeId),
      );
    }
    if (group === "price-range") {
      body.minimum_amount = form.answers.map(({ minimumAmount }) =>
        Number(minimumAmount),
      );
      body.maximum_amount = form.answers.map(({ maximumAmount }) =>
        Number(maximumAmount),
      );
    }
    if (group === "area") {
      body.area = form.answers.map(({ area }) => area.trim());
    }

    setSaving(true);
    clearFeedback();
    try {
      const response = await fetch(
        editing
          ? `/api/backend/admin/question-banks/question/${editing.id}/update`
          : "/api/backend/admin/question-banks/question/store",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Question could not be saved."),
        );
      }
      const wasEditing = Boolean(editing);
      setDialogOpen(false);
      setEditing(null);
      if (!wasEditing && page !== 1) setPage(1);
      else await loadQuestions();
      setMessage(wasEditing ? "Question updated." : "Question created.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error ? error.message : "Question could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  const assign = async () => {
    if (!assigning) return;
    setSaving(true);
    clearFeedback();
    try {
      const response = await fetch(
        "/api/backend/admin/question-banks/question/assign",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            question_bank_id: assigning.id,
            show_order: Number(assignOrder),
            is_active: 1,
          }),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Question order could not be updated."),
        );
      }
      setAssigning(null);
      await loadQuestions();
      setMessage("Question added to the onboarding sequence.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Question order could not be updated.",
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
        `/api/backend/admin/question-banks/question/${pendingDelete.id}/delete`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Question could not be moved to trash."),
        );
      }
      setPendingDelete(null);
      if (items.length === 1 && page > 1) setPage((value) => value - 1);
      else await loadQuestions();
      setMessage("Question moved to trash.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Question could not be moved to trash.",
      );
    } finally {
      setSaving(false);
    }
  };

  const restore = async (item: AdminQuestionBank) => {
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/question-banks/question/restore/${item.id}`,
        { method: "POST" },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Question could not be restored."),
        );
      }
      await loadQuestions();
      setMessage("Question restored.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Question could not be restored.",
      );
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <AdminPageHeader
        eyebrow="Question bank"
        title="Onboarding questions"
        description="Build grouped questions, configure source-specific answer metadata, and choose the three questions shown to users."
        icon={CircleHelp}
        action={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin-panel/questions/ordered"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#dfe4e8] bg-white px-4 text-sm font-bold text-[#252d35]"
            >
              <ListOrdered className="size-4" /> Ordered questions
            </Link>
            {permissions.add && !trashed ? (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#7b61ff] px-4 text-sm font-bold text-white"
              >
                <Plus className="size-4" /> Create question
              </button>
            ) : null}
          </div>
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
          className="grid gap-3 md:grid-cols-[minmax(240px,1fr)_160px_150px_auto]"
        >
          <label className="relative">
            <span className="sr-only">Search questions and answers</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7b8793]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="Search a question, group, or answer…"
            />
          </label>
          <select
            value={status}
            onChange={(event) => {
              clearFeedback();
              setStatus(event.target.value);
              setPage(1);
            }}
            className="filter-control"
            aria-label="Filter questions by status"
          >
            <option value="">All status</option>
            <option value="1">Active</option>
            <option value="0">Inactive</option>
          </select>
          <button
            type="button"
            onClick={() => {
              clearFeedback();
              setTrashed((value) => !value);
              setPage(1);
            }}
            className={`rounded-xl border px-4 text-sm font-semibold ${
              trashed
                ? "border-[#7b61ff] bg-[#f0edff] text-[#654ae2]"
                : "border-[#dfe4e8]"
            }`}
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

      {loading ? (
        <div className="rounded-2xl border border-[#dfe4e8] bg-white p-12 text-center text-[#7b8793]">
          Loading question bank…
        </div>
      ) : null}
      {!loading && !items.length ? (
        <div className="rounded-2xl border border-dashed border-[#ccd4da] bg-white p-12 text-center">
          <CircleHelp className="mx-auto size-9 text-[#7b61ff]" />
          <p className="mt-3 font-bold">No questions match these filters.</p>
          <p className="mt-1 text-sm text-[#7b8793]">
            Clear the search or create the first question for this group.
          </p>
        </div>
      ) : null}

      {!loading
        ? groupedItems.map(([groupName, questions]) => (
            <section
              key={groupName}
              className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm"
            >
              <div className="flex items-center justify-between gap-3 border-b border-[#edf0f2] bg-[#fafbfc] px-5 py-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#7b61ff]">
                    Question group
                  </p>
                  <h2 className="mt-1 text-lg font-bold">{groupName}</h2>
                </div>
                <span className="status-badge bg-[#f0edff] text-[#654ae2]">
                  {questions.length}{" "}
                  {questions.length === 1 ? "question" : "questions"}
                </span>
              </div>
              <div className="divide-y divide-[#edf0f2]">
                {questions.map((item) => (
                  <article key={item.id} className="p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-[#252d35]">
                            {item.question_text}
                          </h3>
                          <span
                            className={`status-badge ${
                              item.is_active
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {item.is_active ? "Active" : "Inactive"}
                          </span>
                          {item.show_order ? (
                            <span className="status-badge bg-[#f0edff] text-[#654ae2]">
                              User order {item.show_order}
                            </span>
                          ) : null}
                        </div>
                        <ul className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                          {item.answers.map((answer, index) => (
                            <li
                              key={answer.id}
                              className="rounded-xl border border-[#e4e8eb] bg-[#fafbfc] p-3"
                            >
                              <p className="text-sm font-bold">
                                {index + 1}. {answer.answer_text}
                              </p>
                              {answer.user_type_id ? (
                                <p className="mt-1 text-xs text-[#68747e]">
                                  User type:{" "}
                                  {audienceOptions.find(
                                    ({ id }) =>
                                      id === String(answer.user_type_id),
                                  )?.label ?? answer.user_type_id}
                                </p>
                              ) : null}
                              {answer.minimum_amount !== null &&
                              answer.maximum_amount !== null ? (
                                <p className="mt-1 text-xs text-[#68747e]">
                                  {money(answer.minimum_amount)} –{" "}
                                  {money(answer.maximum_amount)}
                                </p>
                              ) : null}
                              {answer.area ? (
                                <p className="mt-1 text-xs text-[#68747e]">
                                  Area: {answer.area}
                                </p>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        {trashed ? (
                          <button
                            type="button"
                            onClick={() => void restore(item)}
                            className="inline-flex items-center gap-2 rounded-xl border border-[#dfe4e8] px-3 py-2 text-xs font-bold"
                          >
                            <RotateCcw className="size-4" /> Restore
                          </button>
                        ) : (
                          <>
                            {item.is_active ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setAssignOrder(String(item.show_order ?? 1));
                                  setAssigning(item);
                                }}
                                className="inline-flex items-center gap-2 rounded-xl border border-[#dfe4e8] px-3 py-2 text-xs font-bold"
                              >
                                <ArrowRight className="size-4" />
                                {item.show_order
                                  ? "Change order"
                                  : "Show to users"}
                              </button>
                            ) : null}
                            {permissions.edit ? (
                              <button
                                type="button"
                                onClick={() => openEdit(item)}
                                className="icon-action"
                                aria-label={`Edit ${item.question_text}`}
                              >
                                <Pencil className="size-4" />
                              </button>
                            ) : null}
                            {permissions.delete ? (
                              <button
                                type="button"
                                onClick={() => setPendingDelete(item)}
                                className="icon-action text-red-600"
                                aria-label={`Move ${item.question_text} to trash`}
                              >
                                <Trash2 className="size-4" />
                              </button>
                            ) : null}
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))
        : null}

      <div className="flex flex-col gap-3 rounded-2xl border border-[#dfe4e8] bg-white px-5 py-4 text-sm text-[#66727d] sm:flex-row sm:items-center sm:justify-between">
        <span>
          {total} questions · Page {page} of {Math.max(lastPage, 1)}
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
        <QuestionDialog
          editing={editing}
          groups={groups}
          selectedGroup={selectedGroup}
          form={form}
          setForm={setForm}
          saving={saving}
          onClose={() => setDialogOpen(false)}
          onSubmit={save}
        />
      ) : null}

      {assigning ? (
        <div
          className="fixed inset-0 z-[75] grid place-items-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="assign-question-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="section-eyebrow">User onboarding</p>
                <h2
                  id="assign-question-title"
                  className="mt-1 text-2xl font-bold"
                >
                  Choose display order
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAssigning(null)}
                className="icon-action"
                aria-label="Close order dialog"
              >
                <X className="size-5" />
              </button>
            </div>
            <p className="mt-4 text-sm leading-6 text-[#66727d]">
              {assigning.question_text}
            </p>
            <label className="mt-5 block text-sm font-semibold">
              Position
              <select
                value={assignOrder}
                onChange={(event) => setAssignOrder(event.target.value)}
                className="filter-control mt-2"
              >
                <option value="1">1 · First</option>
                <option value="2">2 · Second</option>
                <option value="3">3 · Third</option>
              </select>
            </label>
            <p className="mt-3 rounded-xl bg-[#f7f5ff] p-3 text-xs leading-5 text-[#654ae2]">
              Up to three active questions can be shown. Existing questions
              shift automatically.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setAssigning(null)}
                className="pagination-link"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void assign()}
                className="rounded-xl bg-[#7b61ff] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save order"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {pendingDelete ? (
        <div
          className="fixed inset-0 z-[75] grid place-items-center bg-black/45 p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="question-delete-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <p className="section-eyebrow text-red-600">Confirm deletion</p>
            <h2 id="question-delete-title" className="mt-1 text-2xl font-bold">
              Move this question to trash?
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#66727d]">
              {pendingDelete.question_text}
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

function QuestionDialog({
  editing,
  groups,
  selectedGroup,
  form,
  setForm,
  saving,
  onClose,
  onSubmit,
}: {
  editing: AdminQuestionBank | null;
  groups: AdminQuestionGroup[];
  selectedGroup: AdminQuestionGroup | null;
  form: QuestionForm;
  setForm: React.Dispatch<React.SetStateAction<QuestionForm>>;
  saving: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent) => Promise<void>;
}) {
  const group = normalizedGroup(selectedGroup);

  const updateAnswer = (index: number, patch: Partial<AnswerForm>) =>
    setForm((current) => ({
      ...current,
      answers: current.answers.map((answer, answerIndex) =>
        answerIndex === index ? { ...answer, ...patch } : answer,
      ),
    }));

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="question-dialog-title"
    >
      <form
        onSubmit={(event) => void onSubmit(event)}
        className="my-auto w-full max-w-3xl rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="section-eyebrow">Question bank</p>
            <h2 id="question-dialog-title" className="mt-1 text-2xl font-bold">
              {editing
                ? "Edit onboarding question"
                : "Create onboarding question"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="icon-action"
            aria-label="Close question dialog"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <label className="text-sm font-semibold">
            Question group
            <select
              autoFocus
              value={form.groupId}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  groupId: event.target.value,
                  answers: [emptyAnswer()],
                }))
              }
              className="filter-control mt-2"
              required
            >
              <option value="">Select a group</option>
              {groups.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-3 self-end rounded-xl border border-[#dfe4e8] p-3.5">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  isActive: event.target.checked,
                }))
              }
              className="size-4 accent-[#7b61ff]"
            />
            <span>
              <b className="block text-sm">Active question</b>
              <span className="text-xs text-[#7b8793]">
                Eligible for user onboarding
              </span>
            </span>
          </label>
        </div>

        <label className="mt-4 block text-sm font-semibold">
          Question text
          <textarea
            value={form.questionText}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                questionText: event.target.value,
              }))
            }
            className="filter-control mt-2 min-h-24 resize-y"
            placeholder="What would you like to ask?"
            maxLength={500}
            required
          />
        </label>

        <div className="mt-5 rounded-2xl border border-[#dfe4e8] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold">Answer options</p>
              <p className="mt-1 text-xs text-[#7b8793]">
                Add one to three answers. Extra fields adapt to the selected
                group.
              </p>
            </div>
            <button
              type="button"
              disabled={form.answers.length >= 3}
              onClick={() =>
                setForm((current) => ({
                  ...current,
                  answers: [...current.answers, emptyAnswer()],
                }))
              }
              className="inline-flex items-center gap-2 rounded-xl border border-[#dfe4e8] px-3 py-2 text-xs font-bold disabled:opacity-40"
            >
              <Plus className="size-4" /> Add answer
            </button>
          </div>
          <div className="mt-4 space-y-3">
            {form.answers.map((answer, index) => (
              <div
                key={index}
                className="rounded-xl border border-[#e4e8eb] bg-[#fafbfc] p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7b61ff]">
                    Answer {index + 1}
                  </p>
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
                    className="icon-action size-8 text-red-600 disabled:opacity-30"
                    aria-label={`Remove answer ${index + 1}`}
                  >
                    <X className="size-4" />
                  </button>
                </div>
                <div
                  className={`mt-3 grid gap-3 ${
                    group === "price-range"
                      ? "md:grid-cols-3"
                      : "md:grid-cols-2"
                  }`}
                >
                  <label className="text-xs font-semibold text-[#66727d]">
                    Answer text
                    <input
                      value={answer.answerText}
                      onChange={(event) =>
                        updateAnswer(index, { answerText: event.target.value })
                      }
                      className="filter-control mt-1"
                      maxLength={500}
                      required
                    />
                  </label>
                  {group === "user-type" ? (
                    <label className="text-xs font-semibold text-[#66727d]">
                      User type
                      <select
                        value={answer.userTypeId}
                        onChange={(event) =>
                          updateAnswer(index, {
                            userTypeId: event.target.value,
                          })
                        }
                        className="filter-control mt-1"
                      >
                        {audienceOptions.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  {group === "area" ? (
                    <label className="text-xs font-semibold text-[#66727d]">
                      Area value
                      <input
                        value={answer.area}
                        onChange={(event) =>
                          updateAnswer(index, { area: event.target.value })
                        }
                        className="filter-control mt-1"
                        placeholder="e.g. Honolulu"
                        maxLength={220}
                        required
                      />
                    </label>
                  ) : null}
                  {group === "price-range" ? (
                    <>
                      <label className="text-xs font-semibold text-[#66727d]">
                        Minimum USD
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={answer.minimumAmount}
                          onChange={(event) =>
                            updateAnswer(index, {
                              minimumAmount: event.target.value,
                            })
                          }
                          className="filter-control mt-1"
                          required
                        />
                      </label>
                      <label className="text-xs font-semibold text-[#66727d]">
                        Maximum USD
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={answer.maximumAmount}
                          onChange={(event) =>
                            updateAnswer(index, {
                              maximumAmount: event.target.value,
                            })
                          }
                          className="filter-control mt-1"
                          required
                        />
                      </label>
                    </>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>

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
