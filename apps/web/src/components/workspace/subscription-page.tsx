import { CheckCircle2, CreditCard, History, UserRound } from "lucide-react";
import Link from "next/link";
import { ProfileSettings } from "./profile-settings";
import { SubscriptionActions } from "./subscription-actions";
import { serverApi } from "@/lib/api/server";
import { getSessionToken, requireSession } from "@/lib/auth/session";
import type {
  PaymentItem,
  ProfessionItem,
  ProfileResponse,
  SubscriptionItem,
  SubscriptionPlanItem,
} from "@/types/workspace";
import type { ListResponse } from "@/types/property";

export const subscriptionTabs = [
  "profile",
  "subscription",
  "billing",
  "history",
] as const;

export type SubscriptionTab = (typeof subscriptionTabs)[number];

export const normalizeSubscriptionTab = (value: string | string[] | undefined) => {
  const candidate = Array.isArray(value) ? value[0] : value;
  return subscriptionTabs.includes(candidate as SubscriptionTab)
    ? (candidate as SubscriptionTab)
    : "subscription";
};

const tabLabels: Record<SubscriptionTab, string> = {
  profile: "Profile",
  subscription: "Subscription",
  billing: "Billing",
  history: "History",
};

export async function SubscriptionPage({
  basePath,
  activeTab = "subscription",
  checkoutBasePath,
  profilePreviewHref,
}: {
  basePath: string;
  activeTab?: SubscriptionTab;
  checkoutBasePath?: string;
  profilePreviewHref?: string;
}) {
  const [, token] = await Promise.all([requireSession(), getSessionToken()]);
  const [
    plansResponse,
    activeResponse,
    paymentsResponse,
    historyResponse,
    profileResponse,
    professionsResponse,
  ] = await Promise.all([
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
    serverApi<ListResponse<PaymentItem>>(
      "/api/v1/payments/list?page=1&length=100",
      {},
      token ?? undefined,
    ),
    serverApi<ListResponse<SubscriptionItem>>(
      "/api/v1/subscriptions/list?page=1&length=100",
      {},
      token ?? undefined,
    ),
    serverApi<ProfileResponse>(
      "/api/v1/profile",
      {},
      token ?? undefined,
    ),
    serverApi<{ status: boolean; data: ProfessionItem[] }>(
      "/api/v1/profile/professions",
      {},
      token ?? undefined,
    ),
  ]);
  const active = activeResponse.data;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <p className="section-eyebrow">Account and access</p>
        <h1 className="mt-1 text-3xl font-bold">Account settings</h1>
      </div>
      <nav
        aria-label="Account settings sections"
        className="flex max-w-3xl gap-1 overflow-x-auto rounded-2xl bg-[#edf1f3] p-1.5"
      >
        {subscriptionTabs.map((tab) => (
          <Link
            key={tab}
            href={`${basePath}?tab=${tab}`}
            aria-current={activeTab === tab ? "page" : undefined}
            className={`min-w-28 flex-1 whitespace-nowrap rounded-xl px-4 py-2.5 text-center text-sm font-bold transition ${
              activeTab === tab
                ? tab === "subscription"
                  ? "bg-[#18222c] text-white shadow-sm"
                  : "bg-white text-[#121a22] shadow-sm"
                : "text-[#566573] hover:bg-white/70"
            }`}
          >
            {tabLabels[tab]}
          </Link>
        ))}
      </nav>

      {activeTab === "profile" ? (
        <ProfileSettings
          initialProfile={profileResponse.data}
          professions={professionsResponse.data}
          profilePreviewHref={profilePreviewHref}
        />
      ) : null}

      {activeTab === "subscription" ? (
        <SubscriptionOverview
          active={active}
          plans={plansResponse.data}
          checkoutBasePath={checkoutBasePath}
        />
      ) : null}

      {activeTab === "billing" ? (
        <BillingHistory payments={paymentsResponse.data.data} />
      ) : null}

      {activeTab === "history" ? (
        <SubscriptionHistory subscriptions={historyResponse.data.data} />
      ) : null}
    </div>
  );
}

function SubscriptionOverview({
  active,
  plans,
  checkoutBasePath,
}: {
  active: SubscriptionItem | null;
  plans: SubscriptionPlanItem[];
  checkoutBasePath?: string;
}) {
  return (
    <div className="space-y-7">
      <div>
        <p className="section-eyebrow">Plans and entitlements</p>
        <h2 className="mt-1 text-2xl font-bold">Subscription</h2>
        <p className="mt-2 text-sm leading-6 text-[#74818d]">
          Reviewer actions persist in PostgreSQL. Real charges stay disabled
          until production payment credentials and signed webhooks are configured.
        </p>
      </div>
      {active ? (
        <section className="rounded-3xl bg-[#18222c] p-6 text-white sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/55">
                Current plan
              </p>
              <h3 className="mt-2 text-3xl font-bold">{active.plan.name}</h3>
              <p className="mt-2 text-sm text-white/65">
                Active through {new Date(active.current_period_end).toLocaleDateString()}
              </p>
            </div>
            <span className="rounded-full bg-emerald-400/15 px-4 py-2 text-sm font-bold text-emerald-200">
              {active.status}
            </span>
          </div>
          <div className="mt-6 max-w-sm">
            <SubscriptionActions active />
          </div>
        </section>
      ) : (
        <section className="rounded-3xl border border-dashed border-[#cfd8df] bg-white p-8 text-center">
          <p className="font-bold">No active subscription</p>
          <p className="mt-2 text-sm text-[#74818d]">Choose a plan below to activate reviewer entitlements.</p>
        </section>
      )}
      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {plans.map((plan) => (
          <article key={plan.id} className="rounded-3xl border border-[#e1e6ea] bg-white p-6 shadow-sm">
            <p className="section-eyebrow">{plan.interval.toLowerCase()}</p>
            <h3 className="mt-2 text-2xl font-bold">{plan.name}</h3>
            <p className="mt-3 text-3xl font-bold">
              ${plan.price}
              <span className="text-sm font-normal text-[#778491]"> / month</span>
            </p>
            <p className="mt-3 text-sm leading-6 text-[#6d7a86]">{plan.description}</p>
            <ul className="my-5 space-y-2">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-center gap-2 text-sm">
                  <CheckCircle2 className="size-4 text-emerald-600" /> {feature}
                </li>
              ))}
            </ul>
            {!active ? (
              checkoutBasePath ? (
                <Link
                  href={`${checkoutBasePath}?plan-id=${encodeURIComponent(plan.id)}&currency=USD`}
                  className="block w-full rounded-xl bg-[#18222c] px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-[#2d3c49]"
                >
                  Continue to payment
                </Link>
              ) : (
                <SubscriptionActions active={false} planId={plan.id} />
              )
            ) : null}
          </article>
        ))}
      </section>
    </div>
  );
}

function BillingHistory({ payments }: { payments: PaymentItem[] }) {
  return (
    <section className="rounded-3xl border border-[#e1e6ea] bg-white p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-[#eef2f5]">
          <CreditCard className="size-5" />
        </span>
        <div>
          <p className="section-eyebrow">Billing history</p>
          <h2 className="font-bold">Recorded payments</h2>
        </div>
      </div>
      <div className="mt-5 overflow-x-auto">
        <table className="data-table min-w-[650px]">
          <thead>
            <tr>
              <th>Date</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Provider</th>
              <th>Paid</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((payment) => (
              <tr key={payment.id}>
                <td>{new Date(payment.created_at).toLocaleDateString()}</td>
                <td>${payment.amount.toFixed(2)} {payment.currency}</td>
                <td><span className="status-badge">{payment.status}</span></td>
                <td>{payment.provider ?? "—"}</td>
                <td>{payment.paid_at ? new Date(payment.paid_at).toLocaleDateString() : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {payments.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#74818d]">No billing history found.</p>
        ) : null}
      </div>
    </section>
  );
}

function SubscriptionHistory({
  subscriptions,
}: {
  subscriptions: SubscriptionItem[];
}) {
  return (
    <section className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-[#eef2f5]">
          <History className="size-5" />
        </span>
        <div>
          <p className="section-eyebrow">Plan history</p>
          <h2 className="font-bold">Subscription history</h2>
        </div>
      </div>
      {subscriptions.map((subscription) => (
        <article key={subscription.id} className="rounded-3xl border border-[#e1e6ea] bg-white p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#eef2f5]">
                <UserRound className="size-5" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold">{subscription.plan.name}</h3>
                  <span className="status-badge">{subscription.status}</span>
                </div>
                <p className="mt-2 text-sm text-[#74818d]">
                  ${subscription.plan.price} · {subscription.plan.interval.toLowerCase()}
                </p>
                <p className="mt-1 text-sm text-[#74818d]">
                  {new Date(subscription.current_period_start).toLocaleDateString()} – {new Date(subscription.current_period_end).toLocaleDateString()}
                </p>
              </div>
            </div>
            <p className="break-all font-mono text-xs text-[#87939d]">{subscription.id}</p>
          </div>
          {subscription.plan.features.length > 0 ? (
            <ul className="mt-5 grid gap-2 border-t border-[#edf0f2] pt-4 sm:grid-cols-2">
              {subscription.plan.features.map((feature) => (
                <li key={feature} className="flex items-center gap-2 text-sm text-[#566573]">
                  <CheckCircle2 className="size-4 text-emerald-600" /> {feature}
                </li>
              ))}
            </ul>
          ) : null}
        </article>
      ))}
      {subscriptions.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#cfd8df] bg-white p-10 text-center text-sm text-[#74818d]">
          No subscription history found.
        </div>
      ) : null}
    </section>
  );
}
