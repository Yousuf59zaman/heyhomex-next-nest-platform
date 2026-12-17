"use client";

import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { useState } from "react";
import type { NotificationItem } from "@/types/workspace";

export function NotificationList({
  initial,
  basePath,
}: {
  initial: NotificationItem[];
  basePath: string;
}) {
  const [items, setItems] = useState(initial);
  const readAll = async () => {
    const response = await fetch(
      "/api/backend/v1/leads/notifications/read-all",
      { method: "POST" },
    );
    if (response.ok)
      setItems((current) =>
        current.map((item) => ({ ...item, is_read: true })),
      );
  };
  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="section-eyebrow">Updates and activity</p>
          <h2 className="mt-1 text-3xl font-bold">Notifications</h2>
        </div>
        <button type="button" onClick={readAll} className="back-link mb-0">
          <CheckCheck className="size-4" /> Mark all read
        </button>
      </div>
      <div className="space-y-3">
        {items.map((item) => (
          <Link
            key={item.id}
            href={`${basePath}/notifications/${item.id}`}
            className={`flex w-full gap-4 rounded-2xl border p-5 text-left transition hover:shadow-md ${item.is_read ? "border-[#e1e6ea] bg-white" : "border-[#a9bed0] bg-[#f2f8fc]"}`}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#18222c] text-white">
              <Bell className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="font-bold">{item.title}</span>
              <span className="mt-1 block text-sm leading-6 text-[#6d7a86]">
                {item.message}
              </span>
              <span className="mt-2 block text-xs text-[#8d98a2]">
                {new Date(item.created_at).toLocaleString()}
              </span>
            </span>
          </Link>
        ))}
        {items.length === 0 ? (
          <div className="empty-panel">
            <p className="text-sm text-[#74818d]">You are all caught up.</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
