"use client";

import Link from "next/link";
import {
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Mail,
  MapPin,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  GoogleCalendarConnect,
  type CalendarStatus,
} from "@/components/workspace/google-calendar-connect";
import type { LeadItem, LeadListResponse, LeadStatus } from "@/types/workspace";

type ViewMode = "Day" | "Week" | "Month";
type Notice = { tone: "success" | "error"; text: string } | null;

const closedStatuses: LeadStatus[] = ["CLOSED_WON", "CLOSED_LOST"];

const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const addDays = (date: Date, amount: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
};

const startOfWeek = (date: Date) => {
  const day = date.getDay();
  return addDays(date, day === 0 ? -6 : 1 - day);
};

const calendarDays = (current: Date) => {
  const first = new Date(current.getFullYear(), current.getMonth(), 1);
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
};

const localDateTimeValue = (value: string | null) => {
  const date = value ? new Date(value) : new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};

const parsePayload = async (response: Response) => {
  const payload = (await response.json()) as {
    message?: string;
    data?: unknown;
  };
  if (!response.ok) throw new Error(payload.message ?? "The request failed.");
  return payload;
};

const statusLabel: Record<LeadStatus, string> = {
  NEW: "Pending",
  CONTACTED: "Contacted",
  QUALIFIED: "Accepted",
  TOUR_SCHEDULED: "Appointment",
  CLOSED_WON: "Closed won",
  CLOSED_LOST: "Closed",
};

const statusClass: Record<LeadStatus, string> = {
  NEW: "bg-amber-50 text-amber-700",
  CONTACTED: "bg-sky-50 text-sky-700",
  QUALIFIED: "bg-emerald-50 text-emerald-700",
  TOUR_SCHEDULED: "bg-indigo-50 text-indigo-700",
  CLOSED_WON: "bg-emerald-50 text-emerald-700",
  CLOSED_LOST: "bg-slate-100 text-slate-600",
};

export function AgentCalendarManager({
  initialLeads,
}: {
  initialLeads: LeadItem[];
}) {
  const [viewMode, setViewMode] = useState<ViewMode>("Month");
  const [now] = useState(() => Date.now());
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [leads, setLeads] = useState(initialLeads);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [calendarStatus, setCalendarStatus] = useState<CalendarStatus | null>(
    null,
  );
  const [rescheduleLead, setRescheduleLead] = useState<LeadItem | null>(null);
  const [rescheduleAt, setRescheduleAt] = useState("");
  const [googleLead, setGoogleLead] = useState<LeadItem | null>(null);
  const [googleStart, setGoogleStart] = useState("");
  const [durationHours, setDurationHours] = useState(1);
  const [durationMinutes, setDurationMinutes] = useState(0);
  const [durationSeconds, setDurationSeconds] = useState(0);

  const monthDays = useMemo(() => calendarDays(currentDate), [currentDate]);
  const weekDays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) =>
        addDays(startOfWeek(currentDate), index),
      ),
    [currentDate],
  );

  const range = useMemo(() => {
    if (viewMode === "Month") {
      return {
        start: dateKey(monthDays[0]),
        end: dateKey(monthDays[monthDays.length - 1]),
      };
    }
    if (viewMode === "Week") {
      return {
        start: dateKey(weekDays[0]),
        end: dateKey(weekDays[weekDays.length - 1]),
      };
    }
    const key = dateKey(currentDate);
    return { start: key, end: key };
  }, [currentDate, monthDays, viewMode, weekDays]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({
        page: "1",
        length: "100",
        type: "2",
        start_date: range.start,
        end_date: range.end,
      });
      const response = await fetch(
        `/api/backend/agent/v1/leads/list?${query.toString()}`,
      );
      const payload = (await response.json()) as LeadListResponse & {
        message?: string;
      };
      if (!response.ok) {
        throw new Error(payload.message ?? "Appointments could not be loaded.");
      }
      setLeads(payload.data.data);
    } catch (error) {
      setNotice({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "Appointments could not be loaded.",
      });
    } finally {
      setLoading(false);
    }
  }, [range.end, range.start]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const leadsByDate = useMemo(() => {
    const grouped = new Map<string, LeadItem[]>();
    for (const lead of leads) {
      if (!lead.scheduled_at || closedStatuses.includes(lead.status)) continue;
      const key = dateKey(new Date(lead.scheduled_at));
      grouped.set(key, [...(grouped.get(key) ?? []), lead]);
    }
    return grouped;
  }, [leads]);

  const selectedAppointments = leadsByDate.get(dateKey(selectedDate)) ?? [];
  const upcoming = useMemo(
    () =>
      leads
        .filter(
          (lead) =>
            lead.scheduled_at &&
            new Date(lead.scheduled_at).getTime() >= now &&
            !closedStatuses.includes(lead.status),
        )
        .sort(
          (left, right) =>
            new Date(left.scheduled_at!).getTime() -
            new Date(right.scheduled_at!).getTime(),
        )
        .slice(0, 8),
    [leads, now],
  );

  const periodTitle = useMemo(() => {
    if (viewMode === "Month") {
      return currentDate.toLocaleDateString(undefined, {
        month: "long",
        year: "numeric",
      });
    }
    if (viewMode === "Week") {
      return `${weekDays[0].toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${weekDays[6].toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
    }
    return currentDate.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }, [currentDate, viewMode, weekDays]);

  const movePeriod = (direction: -1 | 1) => {
    setCurrentDate((value) => {
      if (viewMode === "Month") {
        return new Date(value.getFullYear(), value.getMonth() + direction, 1);
      }
      return addDays(value, direction * (viewMode === "Week" ? 7 : 1));
    });
  };

  const updateLead = async (
    lead: LeadItem,
    body: Record<string, unknown>,
    success: string,
  ) => {
    setBusyId(lead.id);
    setNotice(null);
    try {
      await parsePayload(
        await fetch(`/api/backend/agent/v1/leads/${lead.id}/update`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }),
      );
      setNotice({ tone: "success", text: success });
      await load();
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "The update failed.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const confirmReschedule = async () => {
    if (!rescheduleLead || !rescheduleAt) return;
    const date = new Date(rescheduleAt);
    if (date.getTime() < Date.now()) {
      setNotice({
        tone: "error",
        text: "Choose a future date and time for the appointment.",
      });
      return;
    }
    const lead = rescheduleLead;
    setRescheduleLead(null);
    await updateLead(
      lead,
      { scheduled_at: date.toISOString() },
      "Appointment rescheduled successfully.",
    );
    setSelectedDate(date);
    setCurrentDate(date);
  };

  const confirmGoogleEvent = async () => {
    if (!googleLead || !googleStart) return;
    const start = new Date(googleStart);
    const duration =
      durationHours * 3_600_000 +
      durationMinutes * 60_000 +
      durationSeconds * 1_000;
    if (duration <= 0) {
      setNotice({ tone: "error", text: "Meeting duration must be positive." });
      return;
    }
    const lead = googleLead;
    setBusyId(lead.id);
    setNotice(null);
    try {
      await parsePayload(
        await fetch("/api/backend/agent/v1/calendar/add/event", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title: lead.property?.name ?? "Appointment",
            description:
              lead.notes ?? `Appointment with ${lead.requester.name}`,
            start: start.toISOString(),
            end: new Date(start.getTime() + duration).toISOString(),
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            lead_id: lead.id,
          }),
        }),
      );
      setGoogleLead(null);
      setNotice({
        tone: "success",
        text: "Event added to Google Calendar and marked as scheduled.",
      });
      await load();
    } catch (error) {
      setNotice({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "Google Calendar event could not be created.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const removeGoogleEvent = async (lead: LeadItem) => {
    if (!lead.google_event_id) return;
    setBusyId(lead.id);
    setNotice(null);
    try {
      await parsePayload(
        await fetch(
          `/api/backend/agent/v1/calendar/delete/event/${encodeURIComponent(lead.google_event_id)}`,
          { method: "DELETE" },
        ),
      );
      setNotice({
        tone: "success",
        text: "Event removed from Google Calendar.",
      });
      await load();
    } catch (error) {
      setNotice({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "Google Calendar event could not be removed.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const openReschedule = (lead: LeadItem) => {
    setRescheduleLead(lead);
    setRescheduleAt(localDateTimeValue(lead.scheduled_at));
  };

  const openGoogle = (lead: LeadItem) => {
    setGoogleLead(lead);
    setGoogleStart(localDateTimeValue(lead.scheduled_at));
    setDurationHours(1);
    setDurationMinutes(0);
    setDurationSeconds(0);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="section-eyebrow">Appointments</p>
          <h2 className="mt-1 text-3xl font-bold">Calendar</h2>
          <p className="mt-2 text-sm text-[#74818d]">
            Accept, schedule, reschedule, and sync property tours from one
            workspace.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#dfe4e8] bg-white px-4 text-sm font-bold disabled:opacity-50"
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {notice ? (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-sm font-semibold ${notice.tone === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}
        >
          {notice.text}
        </p>
      ) : null}

      <GoogleCalendarConnect onStatusChange={setCalendarStatus} />

      <section className="overflow-hidden rounded-2xl border border-[#dfe4e8] bg-white shadow-sm">
        <div className="border-b border-[#edf0f2] px-5 py-4">
          <h3 className="font-bold">Upcoming Appointments</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="data-table min-w-[760px]">
            <thead>
              <tr>
                <th>Status</th>
                <th>Date &amp; Time</th>
                <th>Name</th>
                <th>Property</th>
                <th>Contact Info</th>
              </tr>
            </thead>
            <tbody>
              {upcoming.map((lead) => (
                <tr key={lead.id}>
                  <td>
                    <span
                      className={`status-badge ${statusClass[lead.status]}`}
                    >
                      {statusLabel[lead.status]}
                    </span>
                  </td>
                  <td>
                    <Link
                      href={`/agent/leads/${lead.id}`}
                      className="font-semibold hover:underline"
                    >
                      {new Date(lead.scheduled_at!).toLocaleString()}
                    </Link>
                  </td>
                  <td>{lead.requester.name}</td>
                  <td>
                    <b className="block">{lead.property?.name ?? "N/A"}</b>
                    <span className="text-xs text-[#7b8793]">
                      {lead.property?.address ?? ""}
                    </span>
                  </td>
                  <td>{lead.requester.phone ?? lead.requester.email}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {upcoming.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-[#74818d]">
              No upcoming appointments
            </p>
          ) : null}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
        <section className="min-w-0 rounded-2xl border border-[#dfe4e8] bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 border-b border-[#edf0f2] pb-5 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => {
                const today = new Date();
                setCurrentDate(today);
                setSelectedDate(today);
              }}
              className="text-left text-sm font-bold text-[#596773]"
            >
              Today
            </button>
            <div className="inline-flex w-fit overflow-hidden rounded-lg border border-[#dfe4e8]">
              {(["Day", "Week", "Month"] as ViewMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  aria-pressed={viewMode === mode}
                  className={`border-r border-[#dfe4e8] px-4 py-2 text-xs font-bold last:border-r-0 ${viewMode === mode ? "bg-[#18222c] text-white" : "bg-white text-[#5b6874]"}`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between py-5">
            <button
              type="button"
              onClick={() => movePeriod(-1)}
              className="rounded-lg border border-[#e4e8eb] p-2"
              aria-label={`Previous ${viewMode.toLowerCase()}`}
            >
              <ChevronLeft className="size-4" />
            </button>
            <h3 className="text-center text-base font-bold sm:text-lg">
              {periodTitle}
            </h3>
            <button
              type="button"
              onClick={() => movePeriod(1)}
              className="rounded-lg border border-[#e4e8eb] p-2"
              aria-label={`Next ${viewMode.toLowerCase()}`}
            >
              <ChevronRight className="size-4" />
            </button>
          </div>

          {viewMode === "Month" ? (
            <MonthView
              days={monthDays}
              currentDate={currentDate}
              selectedDate={selectedDate}
              leadsByDate={leadsByDate}
              onSelect={(date) => {
                setSelectedDate(date);
                if (date.getMonth() !== currentDate.getMonth()) {
                  setCurrentDate(date);
                }
              }}
            />
          ) : null}
          {viewMode === "Week" ? (
            <WeekView
              days={weekDays}
              selectedDate={selectedDate}
              leadsByDate={leadsByDate}
              onSelect={setSelectedDate}
            />
          ) : null}
          {viewMode === "Day" ? (
            <DayView date={currentDate} leadsByDate={leadsByDate} />
          ) : null}
        </section>

        <section className="rounded-2xl border border-[#dfe4e8] bg-white p-5 shadow-sm">
          <h3 className="text-lg font-bold">
            {selectedDate.toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </h3>
          <div className="mt-5 space-y-4">
            {selectedAppointments.map((lead) => (
              <AppointmentCard
                key={lead.id}
                lead={lead}
                busy={busyId === lead.id}
                googleConnected={Boolean(calendarStatus?.connected)}
                onAccept={() =>
                  void updateLead(
                    lead,
                    { status: "QUALIFIED", add_to_calendar: false },
                    "Lead marked as accepted.",
                  )
                }
                onDecline={() =>
                  void updateLead(
                    lead,
                    { status: "CLOSED_LOST", add_to_calendar: false },
                    "Lead closed.",
                  )
                }
                onToggleCalendar={() =>
                  void updateLead(
                    lead,
                    {
                      status: lead.add_to_calendar
                        ? "QUALIFIED"
                        : "TOUR_SCHEDULED",
                      add_to_calendar: !lead.add_to_calendar,
                    },
                    lead.add_to_calendar
                      ? "Appointment removed from the local calendar."
                      : "Appointment added to the local calendar.",
                  )
                }
                onReschedule={() => openReschedule(lead)}
                onAddGoogle={() => openGoogle(lead)}
                onRemoveGoogle={() => void removeGoogleEvent(lead)}
              />
            ))}
            {selectedAppointments.length === 0 ? (
              <div className="py-10 text-center">
                <CalendarDays className="mx-auto size-10 text-[#c2cad1]" />
                <p className="mt-3 text-sm text-[#74818d]">
                  No appointments scheduled for this date
                </p>
              </div>
            ) : null}
          </div>
        </section>
      </div>

      {rescheduleLead ? (
        <CalendarModal
          title="Reschedule Appointment"
          onClose={() => setRescheduleLead(null)}
          footer={
            <button
              type="button"
              onClick={() => void confirmReschedule()}
              disabled={!rescheduleAt || busyId === rescheduleLead.id}
              className="rounded-xl bg-[#18222c] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              Confirm Reschedule
            </button>
          }
        >
          <p className="text-sm text-[#667481]">
            Rescheduling appointment with <b>{rescheduleLead.requester.name}</b>
          </p>
          <label className="mt-5 block text-sm font-semibold">
            Select New Date &amp; Time
            <input
              type="datetime-local"
              min={localDateTimeValue(new Date().toISOString())}
              value={rescheduleAt}
              onInput={(event) => setRescheduleAt(event.currentTarget.value)}
              className="filter-control mt-2"
            />
          </label>
        </CalendarModal>
      ) : null}

      {googleLead ? (
        <CalendarModal
          title="Add to Google Calendar"
          onClose={() => setGoogleLead(null)}
          footer={
            <button
              type="button"
              onClick={() => void confirmGoogleEvent()}
              disabled={!googleStart || busyId === googleLead.id}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              Add to Google Calendar
            </button>
          }
        >
          <p className="text-sm text-[#667481]">
            Adding <b>{googleLead.property?.name ?? "Appointment"}</b> with{" "}
            {googleLead.requester.name}
          </p>
          <label className="mt-5 block text-sm font-semibold">
            Start Date &amp; Time
            <input
              type="datetime-local"
              value={googleStart}
              onInput={(event) => setGoogleStart(event.currentTarget.value)}
              className="filter-control mt-2"
            />
          </label>
          <fieldset className="mt-5">
            <legend className="text-sm font-semibold">Meeting Duration</legend>
            <div className="mt-2 grid grid-cols-3 gap-3">
              <DurationInput
                label="Hours"
                value={durationHours}
                max={23}
                onChange={setDurationHours}
              />
              <DurationInput
                label="Minutes"
                value={durationMinutes}
                max={59}
                onChange={setDurationMinutes}
              />
              <DurationInput
                label="Seconds"
                value={durationSeconds}
                max={59}
                onChange={setDurationSeconds}
              />
            </div>
          </fieldset>
        </CalendarModal>
      ) : null}
    </div>
  );
}

function MonthView({
  days,
  currentDate,
  selectedDate,
  leadsByDate,
  onSelect,
}: {
  days: Date[];
  currentDate: Date;
  selectedDate: Date;
  leadsByDate: Map<string, LeadItem[]>;
  onSelect: (date: Date) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[700px] grid-cols-7 gap-px overflow-hidden rounded-xl bg-[#dfe4e8] border border-[#dfe4e8]">
        {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((day) => (
          <div
            key={day}
            className="bg-[#f6f8f9] p-3 text-center text-[10px] font-bold text-[#63707b]"
          >
            {day}
          </div>
        ))}
        {days.map((day) => {
          const key = dateKey(day);
          const appointments = leadsByDate.get(key) ?? [];
          const selected = key === dateKey(selectedDate);
          const today = key === dateKey(new Date());
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelect(day)}
              className={`min-h-24 bg-white p-3 text-left transition hover:bg-[#f8fafb] ${day.getMonth() !== currentDate.getMonth() ? "text-[#a7b0b8]" : ""} ${selected ? "ring-2 ring-inset ring-[#6752df]" : ""}`}
              aria-label={`${day.toLocaleDateString()}${appointments.length ? `, ${appointments.length} appointments` : ""}`}
            >
              <span
                className={`grid size-7 place-items-center rounded-full text-xs font-bold ${today ? "bg-[#6752df] text-white" : ""}`}
              >
                {day.getDate()}
              </span>
              {appointments.length ? (
                <span className="mt-2 block rounded bg-indigo-600 px-1.5 py-1 text-center text-[10px] font-bold text-white">
                  {appointments.length} appointment
                  {appointments.length > 1 ? "s" : ""}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function WeekView({
  days,
  selectedDate,
  leadsByDate,
  onSelect,
}: {
  days: Date[];
  selectedDate: Date;
  leadsByDate: Map<string, LeadItem[]>;
  onSelect: (date: Date) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[760px] grid-cols-7 gap-2">
        {days.map((day) => {
          const appointments = leadsByDate.get(dateKey(day)) ?? [];
          return (
            <button
              key={dateKey(day)}
              type="button"
              onClick={() => onSelect(day)}
              className={`min-h-56 rounded-xl border p-3 text-left ${dateKey(day) === dateKey(selectedDate) ? "border-[#6752df] bg-[#f7f5ff]" : "border-[#e3e7ea]"}`}
            >
              <span className="block text-[10px] font-bold uppercase text-[#7b8793]">
                {day.toLocaleDateString(undefined, { weekday: "short" })}
              </span>
              <b className="mt-1 block">{day.getDate()}</b>
              <span className="mt-3 block space-y-2">
                {appointments.map((lead) => (
                  <span
                    key={lead.id}
                    className="block rounded-lg bg-white p-2 text-[10px] shadow-sm"
                  >
                    <b className="block">
                      {new Date(lead.scheduled_at!).toLocaleTimeString([], {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </b>
                    {lead.property?.name ?? lead.subject}
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DayView({
  date,
  leadsByDate,
}: {
  date: Date;
  leadsByDate: Map<string, LeadItem[]>;
}) {
  const appointments = leadsByDate.get(dateKey(date)) ?? [];
  return (
    <div className="max-h-[620px] overflow-y-auto rounded-xl border border-[#e3e7ea]">
      {Array.from({ length: 24 }, (_, hour) => {
        const hourAppointments = appointments.filter(
          (lead) => new Date(lead.scheduled_at!).getHours() === hour,
        );
        return (
          <div
            key={hour}
            className="grid min-h-16 grid-cols-[72px_1fr] border-b border-[#edf0f2] last:border-b-0"
          >
            <span className="border-r border-[#edf0f2] p-3 text-xs font-semibold text-[#7b8793]">
              {new Date(2026, 0, 1, hour).toLocaleTimeString([], {
                hour: "numeric",
              })}
            </span>
            <div className="space-y-2 p-2">
              {hourAppointments.map((lead) => (
                <div
                  key={lead.id}
                  className="rounded-lg bg-indigo-50 p-2 text-xs text-indigo-800"
                >
                  <b>{lead.requester.name}</b> ·{" "}
                  {lead.property?.name ?? lead.subject}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function AppointmentCard({
  lead,
  busy,
  googleConnected,
  onAccept,
  onDecline,
  onToggleCalendar,
  onReschedule,
  onAddGoogle,
  onRemoveGoogle,
}: {
  lead: LeadItem;
  busy: boolean;
  googleConnected: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onToggleCalendar: () => void;
  onReschedule: () => void;
  onAddGoogle: () => void;
  onRemoveGoogle: () => void;
}) {
  const closed = closedStatuses.includes(lead.status);
  return (
    <article className="rounded-xl border border-[#e5e9ec] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1 text-sm font-bold">
            <Clock className="size-3.5" />
            {new Date(lead.scheduled_at!).toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            })}
          </p>
          <p className="mt-2 font-semibold">{lead.requester.name}</p>
        </div>
        <span className={`status-badge ${statusClass[lead.status]}`}>
          {statusLabel[lead.status]}
        </span>
      </div>
      <p className="mt-3 flex items-start gap-2 text-xs text-[#6d7a85]">
        <MapPin className="mt-0.5 size-3.5 shrink-0" />
        {lead.property?.address ?? lead.property?.name ?? "General inquiry"}
      </p>
      <p className="mt-2 flex items-center gap-2 text-xs text-[#6d7a85]">
        {lead.requester.phone ? <PhoneIcon /> : <Mail className="size-3.5" />}
        {lead.requester.phone ?? lead.requester.email}
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {lead.status === "NEW" ? (
          <>
            <ActionButton disabled={busy} onClick={onAccept}>
              <Check className="size-3.5" /> Accept
            </ActionButton>
            <ActionButton disabled={busy} onClick={onDecline} secondary>
              <X className="size-3.5" /> Decline
            </ActionButton>
          </>
        ) : closed ? (
          <button
            type="button"
            disabled
            className="col-span-full rounded-lg bg-[#edf0f2] px-3 py-2 text-xs font-bold text-[#77838d]"
          >
            Closed
          </button>
        ) : (
          <>
            <ActionButton
              disabled={busy || Boolean(lead.google_event_id)}
              onClick={onReschedule}
              secondary
            >
              <Clock className="size-3.5" /> Reschedule
            </ActionButton>
            <ActionButton disabled={busy} onClick={onToggleCalendar}>
              <CalendarCheck className="size-3.5" />
              {lead.add_to_calendar ? "Remove Local" : "Add to Calendar"}
            </ActionButton>
            {googleConnected && !lead.google_event_id ? (
              <ActionButton disabled={busy} onClick={onAddGoogle} secondary>
                Add to Google
              </ActionButton>
            ) : null}
            {lead.google_event_id ? (
              <ActionButton disabled={busy} onClick={onRemoveGoogle} danger>
                <Trash2 className="size-3.5" /> Remove from Google
              </ActionButton>
            ) : null}
          </>
        )}
      </div>
    </article>
  );
}

function PhoneIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.68 2.8a2 2 0 0 1-.45 2.11L8.07 9.9a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.32 1.84.55 2.8.68A2 2 0 0 1 22 16.92Z" />
    </svg>
  );
}

function ActionButton({
  children,
  disabled,
  onClick,
  secondary = false,
  danger = false,
}: {
  children: React.ReactNode;
  disabled: boolean;
  onClick: () => void;
  secondary?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1 rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50 ${danger ? "border border-red-200 bg-red-50 text-red-700" : secondary ? "border border-[#dce2e6] bg-white text-[#485662]" : "bg-[#18222c] text-white"}`}
    >
      {children}
    </button>
  );
}

function CalendarModal({
  title,
  children,
  footer,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  footer: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-black/55 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="my-6 w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-lg font-bold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#e1e5e8] p-2"
            aria-label={`Close ${title}`}
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-5">{children}</div>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#dfe4e8] px-5 py-2.5 text-sm font-bold"
          >
            Cancel
          </button>
          {footer}
        </div>
      </section>
    </div>
  );
}

function DurationInput({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="text-xs font-semibold text-[#667481]">
      {label}
      <input
        type="number"
        min={0}
        max={max}
        value={value}
        onChange={(event) =>
          onChange(Math.min(max, Math.max(0, Number(event.target.value) || 0)))
        }
        className="filter-control mt-1"
      />
    </label>
  );
}
