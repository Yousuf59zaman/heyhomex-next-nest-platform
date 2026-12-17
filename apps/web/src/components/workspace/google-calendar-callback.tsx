"use client";

import { CalendarCheck, CircleX, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

export function GoogleCalendarCallback({
  code,
  state,
  providerError,
}: {
  code: string;
  state: string;
  providerError: string;
}) {
  const [result, setResult] = useState<"processing" | "success" | "error">(
    "processing",
  );
  const [message, setMessage] = useState("Connecting your Google Calendar…");

  useEffect(() => {
    let active = true;
    const connect = async () => {
      if (providerError) {
        setResult("error");
        setMessage(
          providerError === "access_denied"
            ? "Google access was denied."
            : "Google authorization failed.",
        );
        return;
      }
      if (!code || !state) {
        setResult("error");
        setMessage("The Google authorization code or state is missing.");
        return;
      }
      try {
        const response = await fetch(
          "/api/backend/agent/calendar/google/connect",
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ code, state }),
          },
        );
        const payload = (await response.json()) as { message?: string };
        if (!response.ok) {
          throw new Error(
            payload.message ?? "Google Calendar could not be connected.",
          );
        }
        if (!active) return;
        setResult("success");
        setMessage("Your Google Calendar is connected securely.");
      } catch (error) {
        if (!active) return;
        setResult("error");
        setMessage(
          error instanceof Error
            ? error.message
            : "Google Calendar could not be connected.",
        );
      }
    };
    void connect();
    return () => {
      active = false;
    };
  }, [code, providerError, state]);

  return (
    <main className="grid min-h-screen place-items-center bg-[#f5f7f9] px-4 py-10">
      <section className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-xl">
        <span
          className={`mx-auto grid size-16 place-items-center rounded-full ${result === "success" ? "bg-emerald-100 text-emerald-700" : result === "error" ? "bg-red-100 text-red-700" : "bg-blue-100 text-blue-700"}`}
        >
          {result === "success" ? (
            <CalendarCheck className="size-8" />
          ) : result === "error" ? (
            <CircleX className="size-8" />
          ) : (
            <LoaderCircle className="size-8 animate-spin" />
          )}
        </span>
        <h1 className="mt-5 text-2xl font-bold">
          {result === "success"
            ? "Successfully connected"
            : result === "error"
              ? "Connection failed"
              : "Connecting to Google Calendar"}
        </h1>
        <p
          role={result === "error" ? "alert" : "status"}
          className="mt-3 text-sm leading-6 text-[#687580]"
        >
          {message}
        </p>
        <Link
          href="/agent/calendar"
          className="mt-6 inline-flex rounded-xl bg-[#6752df] px-5 py-3 text-sm font-bold text-white"
        >
          Go to calendar
        </Link>
      </section>
    </main>
  );
}
