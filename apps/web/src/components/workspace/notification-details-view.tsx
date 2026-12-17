"use client";

import Link from "next/link";
import { ArrowLeft, Bell, Check, Info, RefreshCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { NotificationItem } from "@/types/workspace";

const NotificationIcon = ({ type }: { type: string }) => {
  if (type.toLowerCase().includes("updated")) {
    return <RefreshCcw className="size-6" />;
  }
  if (type.toLowerCase().includes("lead")) {
    return <Bell className="size-6" />;
  }
  return <Info className="size-6" />;
};

export function NotificationDetailsView({
  initial,
  backHref,
}: {
  initial: NotificationItem;
  backHref: string;
}) {
  const [notification, setNotification] = useState(initial);
  const [message, setMessage] = useState("");
  const markRequested = useRef(false);

  useEffect(() => {
    if (notification.is_read || markRequested.current) return;
    markRequested.current = true;
    const markRead = async () => {
      const response = await fetch(
        `/api/backend/v1/leads/notifications/${notification.id}/read`,
        { method: "POST" },
      );
      if (!response.ok) {
        setMessage(
          "The notification opened, but its read status could not be updated.",
        );
        return;
      }
      const readAt = new Date().toISOString();
      setNotification((current) => ({
        ...current,
        is_read: true,
        read_at: readAt,
      }));
    };
    void markRead();
  }, [notification.id, notification.is_read]);

  const createdAt = new Date(notification.created_at).toLocaleString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const readAt = notification.read_at
    ? new Date(notification.read_at).toLocaleString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <div className="mx-auto w-full max-w-5xl py-2 sm:px-2 sm:py-6">
      <div className="mb-6 flex items-center gap-4">
        <Link
          href={backHref}
          className="grid size-11 place-items-center rounded-full bg-[#f0f1f3] transition-colors hover:bg-[#e2e5e8]"
          aria-label="Back to notifications"
        >
          <ArrowLeft className="size-5 text-[#2c3e50]" />
        </Link>
        <h1 className="text-2xl font-semibold text-[#2c3e50]">
          Notification Details
        </h1>
      </div>

      <article className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <header className="border-b border-gray-200 p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <span
              className={`grid size-12 shrink-0 place-items-center rounded-full ${notification.is_read ? "bg-gray-100 text-gray-500" : "bg-blue-50 text-blue-600"}`}
            >
              <NotificationIcon type={notification.type} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-semibold text-[#2c3e50]">
                {notification.title || "Notification"}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-gray-500">
                <time dateTime={notification.created_at}>{createdAt}</time>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs ${notification.is_read ? "bg-gray-100 text-gray-600" : "bg-blue-50 text-blue-600"}`}
                >
                  {notification.is_read ? <Check className="size-3" /> : null}
                  {notification.is_read ? "Read" : "Unread"}
                </span>
              </div>
            </div>
          </div>
        </header>

        <div className="p-5 sm:p-6">
          <p className="whitespace-pre-wrap leading-7 text-gray-700">
            {notification.message || "No message available"}
          </p>
          {message ? (
            <p
              className="mt-4 text-sm font-semibold text-amber-700"
              role="status"
            >
              {message}
            </p>
          ) : null}
        </div>

        {readAt ? (
          <footer className="border-t border-gray-200 bg-gray-50 p-5 sm:p-6">
            <p className="text-sm text-gray-500">Read on {readAt}</p>
          </footer>
        ) : null}
      </article>
    </div>
  );
}
