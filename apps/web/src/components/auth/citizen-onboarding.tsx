"use client";

import { ArrowRight, CheckCircle2, LoaderCircle, LogOut, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { dashboardPathForRole } from "@/lib/auth/routes";
import type { SessionUser } from "@/types/auth";

interface OnboardingQuestion {
  id: string;
  question: string;
  show_order: number;
  answers: Array<{
    id: string;
    answer: string;
    minimum_amount: number | null;
    maximum_amount: number | null;
    area: string | null;
  }>;
}

export function CitizenOnboarding({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [questions, setQuestions] = useState<OnboardingQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch("/api/backend/auth/onboarding/questions", {
          cache: "no-store",
        });
        const payload = (await response.json()) as {
          status: boolean;
          data?: OnboardingQuestion[];
          message?: string | string[];
        };
        if (!response.ok || !payload.data) {
          throw new Error(messageOf(payload.message) || "Questions could not be loaded.");
        }
        if (active) setQuestions(payload.data);
      } catch (reason) {
        if (active) {
          setError(reason instanceof Error ? reason.message : "Questions could not be loaded.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const answered = useMemo(
    () => questions.filter(({ id }) => Boolean(answers[id])).length,
    [answers, questions],
  );
  const complete = answered === questions.length;

  const submit = async () => {
    if (!complete || saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/backend/auth/onboarding", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          answers: questions.map(({ id }) => ({
            question_id: id,
            answer_id: answers[id],
          })),
        }),
      });
      const payload = (await response.json()) as {
        status: boolean;
        message?: string | string[];
      };
      if (!response.ok || !payload.status) {
        throw new Error(messageOf(payload.message) || "Onboarding could not be completed.");
      }
      router.push(dashboardPathForRole(user.current_user_type.id));
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Onboarding could not be completed.");
      setSaving(false);
    }
  };

  const signOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,#eef5ff,transparent_38%),#f5f7fa] px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto max-w-4xl">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-[#18222c] text-white shadow-lg">
              <Sparkles className="size-5" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#7c8994]">
                HeyHomex profile
              </p>
              <p className="font-bold text-[#18222c]">Personalize your experience</p>
            </div>
          </div>
          <button type="button" onClick={() => void signOut()} className="inline-flex items-center gap-2 rounded-xl border border-[#dce3e8] bg-white px-4 py-2.5 text-sm font-bold text-[#4f606d]">
            <LogOut className="size-4" /> Sign out
          </button>
        </header>

        <section className="mt-7 overflow-hidden rounded-3xl border border-white bg-white shadow-[0_24px_70px_rgba(31,43,56,0.12)]">
          <div className="bg-[#18222c] px-6 py-7 text-white sm:px-9">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-white/55">
              Welcome, {user.first_name}
            </p>
            <h1 className="mt-2 text-3xl font-bold">What matters most in your next home?</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/65">
              Your answers shape property recommendations and lifestyle-fit reports. You can update profile details later.
            </p>
            <div className="mt-6 h-2 overflow-hidden rounded-full bg-white/10" aria-label={`${answered} of ${questions.length} questions answered`}>
              <div className="h-full rounded-full bg-[#ff6666] transition-all" style={{ width: `${questions.length ? (answered / questions.length) * 100 : 0}%` }} />
            </div>
          </div>

          <div className="space-y-5 p-5 sm:p-8">
            {loading ? (
              <div className="grid min-h-56 place-items-center text-[#71808c]">
                <div className="text-center"><LoaderCircle className="mx-auto size-8 animate-spin" /><p className="mt-3 text-sm">Loading your questions…</p></div>
              </div>
            ) : questions.length ? (
              questions.map((question, index) => (
                <fieldset key={question.id} className="rounded-2xl border border-[#e2e7eb] p-5">
                  <legend className="px-2 text-base font-bold text-[#18222c]">
                    <span className="mr-2 text-[#ff6666]">{index + 1}.</span>{question.question}
                  </legend>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {question.answers.map((answer) => {
                      const selected = answers[question.id] === answer.id;
                      return (
                        <label key={answer.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition ${selected ? "border-[#ff6666] bg-[#fff5f5] shadow-sm" : "border-[#e2e7eb] hover:border-[#aab7c1]"}`}>
                          <input type="radio" name={question.id} value={answer.id} checked={selected} onChange={() => setAnswers((current) => ({ ...current, [question.id]: answer.id }))} className="size-4 accent-[#ff6666]" />
                          <span className="min-w-0 text-sm font-semibold text-[#344653]">{answer.answer}</span>
                          {selected ? <CheckCircle2 className="ml-auto size-5 shrink-0 text-[#ff6666]" /> : null}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-[#cfd8df] px-6 py-12 text-center text-sm text-[#70808c]">
                No onboarding questions are active. Ask an administrator to publish the question set.
              </div>
            )}

            {error ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p> : null}

            <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-[#edf0f2] pt-5 sm:flex-row sm:items-center">
              <p className="text-sm text-[#788590]">{answered} of {questions.length} answered</p>
              <button type="button" disabled={!complete || !questions.length || saving} onClick={() => void submit()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#18222c] px-6 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">
                {saving ? <LoaderCircle className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
                {saving ? "Saving profile…" : "Open my workspace"}
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function messageOf(value?: string | string[]) {
  return Array.isArray(value) ? value.join(" ") : value;
}
