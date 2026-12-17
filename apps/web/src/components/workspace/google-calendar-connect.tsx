"use client";

import { CalendarCheck, ExternalLink, Link2Off } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

export interface CalendarStatus {
  configured: boolean;
  connected: boolean;
  expires_at: string | null;
  updated_at: string | null;
}

export function GoogleCalendarConnect({
  onStatusChange,
}: {
  onStatusChange?: (status: CalendarStatus) => void;
}) {
  const [status, setStatus] = useState<CalendarStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/backend/agent/calendar/google/status");
      const payload = (await response.json()) as {
        message?: string;
        data?: CalendarStatus;
      };
      if (!response.ok || !payload.data) {
        throw new Error(payload.message ?? "Calendar status is unavailable.");
      }
      setStatus(payload.data);
      onStatusChange?.(payload.data);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Calendar status is unavailable.",
      );
    } finally {
      setLoading(false);
    }
  }, [onStatusChange]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const connect = async () => {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/backend/agent/calendar/google/auth", {
        method: "POST",
      });
      const payload = (await response.json()) as {
        message?: string;
        data?: { url: string };
      };
      if (!response.ok || !payload.data) {
        throw new Error(
          payload.message ?? "Google Calendar could not be started.",
        );
      }
      window.location.assign(payload.data.url);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Google Calendar could not be started.",
      );
      setLoading(false);
    }
  };

  const disconnect = async () => {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch(
        "/api/backend/agent/calendar/google/disconnect",
        { method: "DELETE" },
      );
      const payload = (await response.json()) as { message?: string };
      if (!response.ok) {
        throw new Error(
          payload.message ?? "Google Calendar could not be disconnected.",
        );
      }
      setMessage("Google Calendar disconnected.");
      await load();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Google Calendar could not be disconnected.",
      );
      setLoading(false);
    }
  };

  return (
    <section
      className="mb-6 rounded-2xl border border-[#dfe4e8] bg-white p-5 shadow-sm"
      aria-busy={loading}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#eef2ff] text-[#6752df]">
            <CalendarCheck className="size-5" />
          </span>
          <div>
            <h3 className="font-bold">Google Calendar</h3>
            <p className="mt-1 text-sm leading-6 text-[#6f7c87]">
              Secure OAuth tokens are exchanged by NestJS and encrypted before
              PostgreSQL storage.
            </p>
            {status?.connected && status.expires_at ? (
              <p className="mt-1 text-xs font-semibold text-emerald-700">
                Connected · Access expires{" "}
                {new Date(status.expires_at).toLocaleString()}
              </p>
            ) : null}
            {status && !status.configured ? (
              <p className="mt-1 text-xs font-semibold text-amber-700">
                Reviewer-safe mode: provider credentials are not configured.
              </p>
            ) : null}
          </div>
        </div>
        {status?.connected ? (
          <button
            type="button"
            disabled={loading}
            onClick={() => void disconnect()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-bold text-red-700 disabled:opacity-50"
          >
            <Link2Off className="size-4" /> Disconnect
          </button>
        ) : (
          <button
            type="button"
            disabled={loading || !status?.configured}
            onClick={() => void connect()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#6752df] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40"
          >
            <ExternalLink className="size-4" /> Connect Google
          </button>
        )}
      </div>
      {message ? (
        <p role="status" className="mt-3 text-sm font-semibold text-[#5d6872]">
          {message}
        </p>
      ) : null}
    </section>
  );
}
