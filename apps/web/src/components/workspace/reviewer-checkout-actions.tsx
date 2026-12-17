"use client";

import { Check, CreditCard, LoaderCircle, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type {
  AvailablePaymentGateway,
  SubscriptionPlanItem,
} from "@/types/workspace";

export function ReviewerCheckoutActions({
  plan,
  gateways,
  initialCurrency,
  persona,
  activePlanId,
}: {
  plan: SubscriptionPlanItem;
  gateways: AvailablePaymentGateway[];
  initialCurrency: string;
  persona: string;
  activePlanId: string | null;
}) {
  const router = useRouter();
  const currencies = useMemo(
    () => [...new Set(gateways.flatMap((gateway) => gateway.currencies))],
    [gateways],
  );
  const safeInitialCurrency = currencies.includes(initialCurrency)
    ? initialCurrency
    : (currencies[0] ?? "USD");
  const [currency, setCurrency] = useState(safeInitialCurrency);
  const availableGateways = gateways.filter((gateway) =>
    gateway.currencies.includes(currency),
  );
  const [selectedGatewayId, setSelectedGatewayId] = useState(
    availableGateways[0]?.id ?? "",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const isCurrentPlan = activePlanId === plan.id;

  const chooseCurrency = (nextCurrency: string) => {
    setCurrency(nextCurrency);
    const firstGateway = gateways.find((gateway) =>
      gateway.currencies.includes(nextCurrency),
    );
    setSelectedGatewayId(firstGateway?.id ?? "");
    setError("");
    setSuccess("");
  };

  const activate = async () => {
    if (isCurrentPlan || !selectedGatewayId) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch("/api/backend/v1/subscriptions/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan_id: plan.id }),
      });
      const payload = (await response.json().catch(() => null)) as {
        message?: string | string[];
      } | null;
      if (!response.ok) {
        const message = Array.isArray(payload?.message)
          ? payload.message.join(" ")
          : payload?.message;
        throw new Error(message || "Unable to activate this reviewer plan.");
      }
      setSuccess(
        "Reviewer subscription activated in PostgreSQL. No external charge was made.",
      );
      router.refresh();
    } catch (activationError) {
      setError(
        activationError instanceof Error
          ? activationError.message
          : "Unable to activate this reviewer plan.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <section aria-labelledby="currency-heading">
        <h2 id="currency-heading" className="text-lg font-bold">
          1. Select checkout currency
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {currencies.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => chooseCurrency(item)}
              aria-pressed={currency === item}
              className={`rounded-xl border px-4 py-2.5 text-sm font-bold transition ${
                currency === item
                  ? "border-[#18222c] bg-[#18222c] text-white"
                  : "border-[#dce3e8] bg-white text-[#53616d] hover:border-[#9eabb5]"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="gateway-heading">
        <h2 id="gateway-heading" className="text-lg font-bold">
          2. Choose a configured gateway
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {availableGateways.map((gateway) => {
            const selected = selectedGatewayId === gateway.id;
            return (
              <button
                key={gateway.id}
                type="button"
                onClick={() => setSelectedGatewayId(gateway.id)}
                aria-pressed={selected}
                className={`flex min-h-24 items-center gap-4 rounded-2xl border p-4 text-left transition ${
                  selected
                    ? "border-[#18222c] bg-[#f2f5f7] shadow-sm"
                    : "border-[#dfe5e9] bg-white hover:border-[#aeb9c1]"
                }`}
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#18222c] text-white">
                  <CreditCard className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{gateway.name}</span>
                  <span className="mt-1 block text-xs text-[#75828d]">
                    {gateway.mode ? `${gateway.mode} mode` : "Configured"} ·{" "}
                    {currency}
                  </span>
                </span>
                {selected ? (
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-emerald-600 text-white">
                    <Check className="size-4" />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        {availableGateways.length === 0 ? (
          <p className="mt-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
            No active gateway is configured for {currency}.
          </p>
        ) : null}
      </section>

      <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
        <p className="flex items-center gap-2 font-bold">
          <ShieldCheck className="size-5" /> Reviewer-safe checkout
        </p>
        <p className="mt-1">
          This build validates the complete plan and entitlement workflow
          without sending card data or charging a payment provider. Live payment
          requires production credentials, signed webhooks, and a deployment
          security review.
        </p>
      </div>

      <button
        type="button"
        onClick={activate}
        disabled={busy || isCurrentPlan || !selectedGatewayId}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ed5c5c] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#d94e4e] disabled:cursor-not-allowed disabled:bg-[#aeb7be]"
      >
        {busy ? <LoaderCircle className="size-4 animate-spin" /> : null}
        {busy
          ? "Activating…"
          : isCurrentPlan
            ? "Current plan active"
            : "Activate reviewer subscription"}
      </button>
      {error ? (
        <p
          className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      {success ? (
        <div
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          role="status"
        >
          <p>{success}</p>
          <Link
            href={`/${persona}/subscription`}
            className="mt-2 inline-block font-bold underline"
          >
            Review subscription status
          </Link>
        </div>
      ) : null}
    </div>
  );
}
