"use client";

import Link from "next/link";
import { Crown, LockKeyhole, Phone, Send, X } from "lucide-react";
import { useEffect, useId, useState } from "react";

type DialogType = "contact" | "premium" | null;

export function AgentContactButton({
  agentId,
  agentName,
  persona,
  hasActiveSubscription,
}: {
  agentId: string;
  agentName: string;
  persona: string;
  hasActiveSubscription: boolean;
}) {
  const [dialog, setDialog] = useState<DialogType>(null);
  const [fullName, setFullName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const titleId = useId();
  const firstName = agentName.split(" ")[0] || "Agent";

  useEffect(() => {
    if (!dialog) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) setDialog(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [busy, dialog]);

  const openContact = () => {
    setError("");
    setSuccess("");
    setDialog(hasActiveSubscription ? "contact" : "premium");
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = fullName.trim();
    const trimmedMessage = message.trim();
    setError("");
    setSuccess("");
    if (!trimmedName || !trimmedMessage) {
      setError("Please enter your full name and a message.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/backend/v1/leads/store", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          agent_id: agentId,
          subject: `Message from ${trimmedName}`,
          message: trimmedMessage,
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          message?: string | string[];
        } | null;
        const responseMessage = Array.isArray(payload?.message)
          ? payload.message.join(" ")
          : payload?.message;
        throw new Error(responseMessage || "Unable to send your message.");
      }
      setSuccess(`Your message was sent to ${firstName}.`);
      setFullName("");
      setMessage("");
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "Unable to send your message.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={openContact}
        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-[#ff6666] px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-[#ef5555]"
      >
        <Phone className="size-4" /> Contact {firstName}
      </button>

      {dialog ? (
        <div
          className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/55 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target && !busy) setDialog(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="my-auto w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#f4f4f6]">
                  {dialog === "premium" ? (
                    <Crown className="size-5 text-[#d97706]" />
                  ) : (
                    <Send className="size-5 text-[#18222c]" />
                  )}
                </span>
                <h2
                  id={titleId}
                  className="text-xl font-semibold text-[#121a22]"
                >
                  {dialog === "premium"
                    ? "Premium Access Required"
                    : `Contact ${firstName}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDialog(null)}
                disabled={busy}
                className="rounded-lg border border-[#e4e8eb] p-2 text-[#667482] disabled:opacity-50"
                aria-label="Close dialog"
              >
                <X className="size-4" />
              </button>
            </div>

            {dialog === "premium" ? (
              <div className="flex flex-col items-center gap-5 py-6">
                <span className="grid size-20 place-items-center rounded-full bg-[#f4f4f6]">
                  <LockKeyhole className="size-10 text-[#6b7280]" />
                </span>
                <p className="text-center text-sm leading-6 text-[#435260]">
                  Contacting an agent is available to Premium subscribers.
                  Choose a plan to unlock direct introductions.
                </p>
                <div className="flex w-full flex-col gap-3">
                  <Link
                    href={`/${persona}/subscription?tab=subscription`}
                    className="rounded-xl bg-[#18222c] px-5 py-3 text-center text-sm font-bold text-white"
                    onClick={() => setDialog(null)}
                  >
                    Upgrade to Premium
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDialog(null)}
                    className="rounded-xl border border-[#e4e8eb] px-5 py-3 text-sm font-semibold text-[#435260]"
                  >
                    Maybe Later
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-6 flex flex-col gap-5">
                <label className="flex flex-col gap-2 text-sm font-semibold text-[#121a22]">
                  Full Name <span className="sr-only">required</span>
                  <input
                    autoFocus
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    maxLength={120}
                    autoComplete="name"
                    placeholder="Enter your full name"
                    className="filter-control font-normal"
                  />
                </label>
                <label className="flex flex-col gap-2 text-sm font-semibold text-[#121a22]">
                  Message <span className="sr-only">required</span>
                  <textarea
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    maxLength={3000}
                    rows={5}
                    placeholder="Tell the agent how they can help"
                    className="filter-control min-h-32 resize-y font-normal"
                  />
                </label>
                <div aria-live="polite" className="min-h-5 text-sm">
                  {error ? <p className="text-red-600">{error}</p> : null}
                  {success ? (
                    <p className="text-emerald-700">{success}</p>
                  ) : null}
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-[#18222c] px-6 py-3.5 text-sm font-bold text-white disabled:opacity-60"
                >
                  {busy ? "Sending…" : "Contact Agent"}
                </button>
              </form>
            )}
          </section>
        </div>
      ) : null}
    </>
  );
}
