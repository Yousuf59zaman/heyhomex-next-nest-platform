import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ReceiptText,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReviewerCheckoutActions } from "@/components/workspace/reviewer-checkout-actions";
import { serverApi } from "@/lib/api/server";
import { getSessionToken, requireSession } from "@/lib/auth/session";
import type {
  AvailablePaymentGateway,
  SubscriptionItem,
  SubscriptionPlanItem,
} from "@/types/workspace";

const firstValue = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

function PlanMissing({ invalid = false }: { invalid?: boolean }) {
  return (
    <div className="mx-auto grid min-h-[65vh] max-w-md place-items-center py-10">
      <section className="w-full rounded-3xl border border-red-100 bg-white p-7 text-center shadow-lg sm:p-9">
        <span className="mx-auto grid size-20 place-items-center rounded-full bg-red-50 text-red-600">
          <AlertTriangle className="size-9" />
        </span>
        <h1 className="mt-6 text-3xl font-bold">
          {invalid ? "Plan not available" : "No Plan Selected"}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#6d7a86]">
          {invalid
            ? "This plan is unavailable or no longer active. Choose an available plan to continue."
            : "Please select a subscription plan before proceeding to payment."}
        </p>
        <div className="mt-7 space-y-3">
          <Link
            href="/kamaina/subscription"
            className="block w-full rounded-xl bg-[#ed5c5c] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#d94e4e]"
          >
            View plans and pricing
          </Link>
          <Link
            href="/kamaina"
            className="block w-full rounded-xl px-5 py-3 text-sm font-bold text-[#52606b] hover:bg-[#f3f5f6]"
          >
            Back to dashboard
          </Link>
        </div>
      </section>
    </div>
  );
}

export default async function KamainaPaymentPage({
  params,
  searchParams,
}: {
  params: Promise<{ persona: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ persona }, query] = await Promise.all([params, searchParams]);
  if (persona !== "kamaina") notFound();
  await requireSession();

  const planId = firstValue(query["plan-id"]) ?? firstValue(query.planId);
  if (!planId) return <PlanMissing />;

  const token = await getSessionToken();
  const [plansResponse, activeResponse, gatewaysResponse] = await Promise.all([
    serverApi<{ status: boolean; data: SubscriptionPlanItem[] }>(
      "/api/v1/subscriptions/plans",
      {},
      token ?? undefined,
    ),
    serverApi<{ status: boolean; data: SubscriptionItem | null }>(
      "/api/v1/subscriptions/active",
      {},
      token ?? undefined,
    ),
    serverApi<{ status: boolean; data: AvailablePaymentGateway[] }>(
      "/api/v1/payment-gateways/available",
      {},
      token ?? undefined,
    ),
  ]);
  const plan = plansResponse.data.find((item) => item.id === planId);
  if (!plan) return <PlanMissing invalid />;

  const requestedCurrency = firstValue(query.currency)?.toUpperCase();
  const initialCurrency = requestedCurrency === "BDT" ? "BDT" : "USD";

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <div>
        <Link
          href="/kamaina/subscription"
          className="inline-flex items-center gap-2 text-sm font-bold text-[#526b7e] hover:underline"
        >
          <ArrowLeft className="size-4" /> Back to plans
        </Link>
        <p className="section-eyebrow mt-6">Kamaina checkout</p>
        <h1 className="mt-1 text-3xl font-bold sm:text-4xl">
          Review your plan
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#74818d]">
          Confirm the configured gateway and activate reviewer access. No
          payment credentials are collected in this environment.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="rounded-3xl border border-[#e1e6ea] bg-white p-6 shadow-sm sm:p-8">
          <ReviewerCheckoutActions
            plan={plan}
            gateways={gatewaysResponse.data}
            initialCurrency={initialCurrency}
            persona={persona}
            activePlanId={activeResponse.data?.plan.id ?? null}
          />
        </section>

        <aside className="h-fit rounded-3xl bg-[#18222c] p-6 text-white shadow-lg sm:p-7">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-white/10">
              <ReceiptText className="size-5" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/50">
                Plan summary
              </p>
              <h2 className="mt-1 text-xl font-bold">{plan.name}</h2>
            </div>
          </div>
          <p className="mt-5 text-sm leading-6 text-white/65">
            {plan.description}
          </p>
          <div className="my-6 border-y border-white/10 py-5">
            <div className="flex items-end justify-between gap-3">
              <span className="text-sm text-white/60">Plan price</span>
              <span className="text-3xl font-bold">
                ${plan.price.toFixed(2)}
              </span>
            </div>
            <p className="mt-1 text-right text-xs text-white/45">
              USD · {plan.interval.toLowerCase()}
            </p>
          </div>
          <ul className="space-y-3">
            {plan.features.map((feature) => (
              <li key={feature} className="flex gap-2 text-sm text-white/75">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-300" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
