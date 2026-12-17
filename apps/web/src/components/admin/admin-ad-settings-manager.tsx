"use client";

import { Calculator, MousePointerClick, Save, Settings2 } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import type {
  AdminAdSettingsMutationResponse,
  AdminAdSettingsResponse,
} from "@/types/admin";
import { AdminPageHeader } from "./admin-page-header";

const decimalPattern = /^\d+(?:\.\d{1,5})?$/;

const readMessage = async (response: Response, fallback: string) => {
  const payload = (await response.json()) as { message?: string | string[] };
  return Array.isArray(payload.message)
    ? payload.message.join(" ")
    : (payload.message ?? fallback);
};

export function AdminAdSettingsManager() {
  const [form, setForm] = useState({ cpc: "", cpm: "" });
  const [canEdit, setCanEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch("/api/backend/admin/ads-settings");
        const payload = (await response.json()) as
          | AdminAdSettingsResponse
          | { message?: string };
        if (!response.ok || !("data" in payload)) {
          throw new Error(
            "message" in payload && payload.message
              ? payload.message
              : "Ad settings could not be loaded.",
          );
        }
        if (!active) return;
        setForm({
          cpc: String(payload.data.data.cpc_value),
          cpm: String(payload.data.data.cpm_value),
        });
        setCanEdit(payload.data.permissions.edit);
      } catch (error) {
        if (!active) return;
        setIsError(true);
        setMessage(
          error instanceof Error
            ? error.message
            : "Ad settings could not be loaded.",
        );
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const estimatedSpend = useMemo(() => {
    const cpc = Number(form.cpc) || 0;
    const cpm = Number(form.cpm) || 0;
    return {
      clicks: 100 * cpc,
      impressions: 10 * cpm,
      combined: 100 * cpc + 10 * cpm,
    };
  }, [form]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setMessage("");
    setIsError(false);
    const valid = [form.cpc, form.cpm].every(
      (value) =>
        decimalPattern.test(value) &&
        Number(value) >= 0 &&
        Number(value) <= 100000,
    );
    if (!valid) {
      setIsError(true);
      setMessage(
        "CPC and CPM must be positive values with no more than five decimal places.",
      );
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/backend/admin/ads-settings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          cpc_value: Number(form.cpc),
          cpm_value: Number(form.cpm),
        }),
      });
      if (!response.ok) {
        throw new Error(
          await readMessage(response, "Ad settings could not be saved."),
        );
      }
      const payload =
        (await response.json()) as AdminAdSettingsMutationResponse;
      setForm({
        cpc: String(payload.data.cpc_value),
        cpm: String(payload.data.cpm_value),
      });
      setMessage("Advertising rates saved and applied to campaign balances.");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Ad settings could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1080px] space-y-6">
      <AdminPageHeader
        eyebrow="Advertising configuration"
        title="Ad settings"
        description="Set the global cost-per-click and cost-per-thousand-impressions rates used by campaign balance calculations."
        icon={Settings2}
      />

      <section className="grid gap-4 md:grid-cols-3">
        <div className="metric-tile">
          <MousePointerClick className="size-5 text-violet-600" />
          <p className="mt-3 text-2xl font-bold">
            ${estimatedSpend.clicks.toFixed(2)}
          </p>
          <p className="text-xs text-[#77838e]">Estimated 100 clicks</p>
        </div>
        <div className="metric-tile">
          <Calculator className="size-5 text-blue-600" />
          <p className="mt-3 text-2xl font-bold">
            ${estimatedSpend.impressions.toFixed(2)}
          </p>
          <p className="text-xs text-[#77838e]">Estimated 10,000 impressions</p>
        </div>
        <div className="metric-tile">
          <Settings2 className="size-5 text-emerald-600" />
          <p className="mt-3 text-2xl font-bold">
            ${estimatedSpend.combined.toFixed(2)}
          </p>
          <p className="text-xs text-[#77838e]">Combined example spend</p>
        </div>
      </section>

      <form
        onSubmit={save}
        className="rounded-2xl border border-[#dfe4e8] bg-white p-6 shadow-sm sm:p-8"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <RateField
            label="CPC value"
            description="Charge applied for every recorded advertisement click."
            value={form.cpc}
            disabled={loading || !canEdit}
            onChange={(value) =>
              setForm((current) => ({ ...current, cpc: value }))
            }
          />
          <RateField
            label="CPM value"
            description="Charge applied for each 1,000 recorded impressions."
            value={form.cpm}
            disabled={loading || !canEdit}
            onChange={(value) =>
              setForm((current) => ({ ...current, cpm: value }))
            }
          />
        </div>
        <div className="mt-6 flex flex-col gap-3 border-t border-[#edf0f2] pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold">Global campaign pricing</p>
            <p className="mt-1 text-xs text-[#74818d]">
              Changes affect balance calculations on the advertisement review
              dashboard immediately.
            </p>
            {message ? (
              <p
                role={isError ? "alert" : "status"}
                className={`mt-2 text-sm ${isError ? "text-red-600" : "text-emerald-700"}`}
              >
                {message}
              </p>
            ) : null}
          </div>
          <button
            type="submit"
            disabled={loading || saving || !canEdit}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#7b61ff] px-5 text-sm font-bold text-white disabled:opacity-50"
          >
            <Save className="size-4" />
            {saving ? "Saving…" : "Save settings"}
          </button>
        </div>
      </form>
    </div>
  );
}

function RateField({
  label,
  description,
  value,
  disabled,
  onChange,
}: {
  label: string;
  description: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label className="rounded-2xl border border-[#dfe4e8] bg-[#fafbfc] p-5">
      <span className="text-sm font-bold">{label}</span>
      <span className="mt-1 block text-xs leading-5 text-[#74818d]">
        {description}
      </span>
      <span className="relative mt-4 block">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-[#74818d]">
          $
        </span>
        <input
          type="number"
          inputMode="decimal"
          min="0"
          max="100000"
          step="0.00001"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className="filter-control pl-8 text-lg font-bold disabled:opacity-60"
          required
        />
      </span>
    </label>
  );
}
