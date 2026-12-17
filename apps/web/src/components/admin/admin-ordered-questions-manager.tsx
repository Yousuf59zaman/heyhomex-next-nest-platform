"use client";

import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CircleHelp,
  GripVertical,
  ListOrdered,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type {
  AdminOrderedQuestion,
  AdminOrderedQuestionsResponse,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  return Array.isArray(payload.message)
    ? payload.message.join(" ")
    : (payload.message ?? fallback);
};

export function AdminOrderedQuestionsManager() {
  const [items, setItems] = useState<AdminOrderedQuestion[]>([]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const clearFeedback = () => {
    setMessage("");
    setIsError(false);
  };

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const response = await fetch(
        "/api/backend/admin/question-banks/question/show-to-user/list",
      );
      const payload = (await response.json()) as
        AdminOrderedQuestionsResponse | { message?: string };
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          "message" in payload && payload.message
            ? payload.message
            : "Ordered questions could not be loaded.",
        );
      }
      setItems(payload.data);
    } catch (error) {
      setItems([]);
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Ordered questions could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const move = async (item: AdminOrderedQuestion, showOrder: number) => {
    if (
      showOrder < 1 ||
      showOrder > items.length ||
      showOrder === item.show_order
    ) {
      return;
    }
    setSavingId(item.id);
    clearFeedback();
    try {
      const response = await fetch(
        "/api/backend/admin/question-banks/question/assign",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            question_bank_id: item.question_bank_id,
            show_order: showOrder,
            is_active: item.is_active ? 1 : 0,
          }),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Question order could not be changed."),
        );
      }
      await load();
      setMessage(`Question moved to position ${showOrder}.`);
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Question order could not be changed.",
      );
    } finally {
      setSavingId(null);
    }
  };

  const remove = async (item: AdminOrderedQuestion) => {
    setSavingId(item.id);
    clearFeedback();
    try {
      const response = await fetch(
        `/api/backend/admin/question-banks/question/${item.id}/assign/remove`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            question_bank_id: item.question_bank_id,
            show_order: item.show_order,
            is_active: item.is_active ? 1 : 0,
          }),
        },
      );
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Question could not be removed."),
        );
      }
      await load();
      setMessage("Question removed and remaining positions normalized.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Question could not be removed.",
      );
    } finally {
      setSavingId(null);
    }
  };

  const drop = (targetOrder: number) => {
    const dragged = items.find(({ id }) => id === draggingId);
    setDraggingId(null);
    if (dragged) void move(dragged, targetOrder);
  };

  return (
    <div className="mx-auto max-w-[980px] space-y-6">
      <AdminPageHeader
        eyebrow="Question bank"
        title="Ordered user questions"
        description="Control the exact three-step sequence shown during user discovery and onboarding."
        icon={ListOrdered}
        action={
          <Link
            href="/admin-panel/questions"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#dfe4e8] bg-white px-4 text-sm font-bold text-[#252d35]"
          >
            <ArrowLeft className="size-4" /> All questions
          </Link>
        }
      />

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#dfe4e8] bg-white p-5 shadow-sm sm:col-span-2">
          <p className="section-eyebrow">Sequence readiness</p>
          <div className="mt-3 flex items-end gap-2">
            <span className="text-4xl font-black text-[#252d35]">
              {items.length}
            </span>
            <span className="pb-1 text-sm text-[#66727d]">of 3 configured</span>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#eceff2]">
            <div
              className="h-full rounded-full bg-[#7b61ff] transition-all"
              style={{ width: `${(items.length / 3) * 100}%` }}
            />
          </div>
        </div>
        <div className="rounded-2xl bg-[#1d1f23] p-5 text-white shadow-sm">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/60">
            Editing tip
          </p>
          <p className="mt-3 text-sm leading-6 text-white/85">
            Drag cards, or use the arrow buttons for keyboard-accessible
            ordering.
          </p>
        </div>
      </section>

      {message ? (
        <p
          className={`rounded-xl border px-4 py-3 text-sm ${
            isError
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
          role={isError ? "alert" : "status"}
        >
          {message}
        </p>
      ) : null}

      <section className="space-y-3" aria-label="Ordered onboarding questions">
        {items.map((item, index) => (
          <article
            key={item.id}
            draggable={savingId === null}
            onDragStart={() => setDraggingId(item.id)}
            onDragEnd={() => setDraggingId(null)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={() => drop(item.show_order)}
            onPointerUp={() => {
              if (draggingId) drop(item.show_order);
            }}
            className={`rounded-2xl border bg-white p-5 shadow-sm transition ${
              draggingId === item.id
                ? "border-[#7b61ff] opacity-60"
                : "border-[#dfe4e8]"
            }`}
          >
            <div className="flex items-start gap-4">
              <button
                type="button"
                draggable={savingId === null}
                onDragStart={(event) => {
                  event.stopPropagation();
                  setDraggingId(item.id);
                }}
                onDragEnd={(event) => {
                  event.stopPropagation();
                  setDraggingId(null);
                }}
                onPointerDown={(event) => {
                  event.stopPropagation();
                  setDraggingId(item.id);
                }}
                onPointerCancel={() => setDraggingId(null)}
                className="mt-1 touch-none cursor-grab rounded-lg p-1 text-[#9aa4ad] active:cursor-grabbing"
                aria-label={`Drag question ${item.show_order}`}
                tabIndex={-1}
              >
                <GripVertical className="size-5" />
              </button>
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#f0edff] text-lg font-black text-[#654ae2]">
                {item.show_order}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold text-[#252d35]">
                    {item.question_bank.question_text}
                  </h2>
                  <span className="status-badge bg-emerald-50 text-emerald-700">
                    Active
                  </span>
                </div>
                <p className="mt-1 text-xs font-bold uppercase tracking-[0.12em] text-[#7b61ff]">
                  {item.question_bank.question_group.name}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {item.question_bank.answers.map((answer) => (
                    <span
                      key={answer.id}
                      className="rounded-lg border border-[#e3e7ea] bg-[#fafbfc] px-2.5 py-1.5 text-xs text-[#5f6b75]"
                    >
                      {answer.answer_text}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={index === 0 || savingId !== null}
                  onClick={() => void move(item, item.show_order - 1)}
                  className="icon-action disabled:opacity-30"
                  aria-label={`Move ${item.question_bank.question_text} up`}
                >
                  <ArrowUp className="size-4" />
                </button>
                <button
                  type="button"
                  disabled={index === items.length - 1 || savingId !== null}
                  onClick={() => void move(item, item.show_order + 1)}
                  className="icon-action disabled:opacity-30"
                  aria-label={`Move ${item.question_bank.question_text} down`}
                >
                  <ArrowDown className="size-4" />
                </button>
                <button
                  type="button"
                  disabled={savingId !== null}
                  onClick={() => void remove(item)}
                  className="icon-action text-red-600 disabled:opacity-30"
                  aria-label={`Remove ${item.question_bank.question_text} from user sequence`}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          </article>
        ))}
        {loading ? (
          <div className="rounded-2xl border border-[#dfe4e8] bg-white p-12 text-center text-[#7b8793]">
            Loading ordered questions…
          </div>
        ) : null}
        {!loading && !items.length ? (
          <div className="rounded-2xl border border-dashed border-[#ccd4da] bg-white p-12 text-center">
            <CircleHelp className="mx-auto size-10 text-[#7b61ff]" />
            <p className="mt-3 font-bold">No user questions configured.</p>
            <p className="mt-1 text-sm text-[#7b8793]">
              Return to the question bank and assign up to three active
              questions.
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
