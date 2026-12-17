import Image from "next/image";
import Link from "next/link";
import {
  BadgeCheck,
  Building2,
  Search,
  UserRound,
  UsersRound,
} from "lucide-react";
import { serverApi } from "@/lib/api/server";
import { getSessionToken } from "@/lib/auth/session";
import type { AgentListResponse } from "@/types/workspace";

const pageSize = 6;

const firstValue = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export default async function AgentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ persona: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ persona }, query, token] = await Promise.all([
    params,
    searchParams,
    getSessionToken(),
  ]);
  const search = firstValue(query.q)?.trim() ?? "";
  const tab = firstValue(query.tab) === "homex" ? "homex" : "mls";
  const requestedPage = Number(firstValue(query.page) ?? "1");
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;
  const apiQuery = new URLSearchParams({
    page: String(page),
    length: String(pageSize),
    is_register: tab === "homex" ? "1" : "0",
  });
  if (search) apiQuery.set("search", search);

  const response = await serverApi<AgentListResponse>(
    `/api/v1/user-types/5/users?${apiQuery}`,
    {},
    token ?? undefined,
  );
  const { data: agents, meta } = response.data;
  const basePath = `/${persona}/agents`;

  const hrefFor = (overrides: { tab?: "mls" | "homex"; page?: number }) => {
    const nextQuery = new URLSearchParams();
    nextQuery.set("tab", overrides.tab ?? tab);
    if (search) nextQuery.set("q", search);
    const nextPage = overrides.page ?? 1;
    if (nextPage > 1) nextQuery.set("page", String(nextPage));
    return `${basePath}?${nextQuery}`;
  };

  const returnQuery = new URLSearchParams({ tab });
  if (search) returnQuery.set("q", search);
  if (page > 1) returnQuery.set("page", String(page));

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-6">
      <header>
        <p className="section-eyebrow">Local expertise</p>
        <h1 className="mt-1 text-3xl font-bold text-[#2c3e50]">
          Agent Listing
        </h1>
        <p className="mt-2 text-sm text-[#74818d]">
          Find a professional who understands your preferred island lifestyle.
        </p>
      </header>

      <nav
        aria-label="Agent directory type"
        className="flex w-fit rounded-xl bg-[#f0f1f3] p-1.5"
      >
        <Link
          href={hrefFor({ tab: "mls" })}
          aria-current={tab === "mls" ? "page" : undefined}
          className={`rounded-lg px-5 py-2 text-sm font-semibold transition-colors ${
            tab === "mls" ? "bg-[#18222c] text-white" : "text-[#18222c]"
          }`}
        >
          MLS Agent
        </Link>
        <Link
          href={hrefFor({ tab: "homex" })}
          aria-current={tab === "homex" ? "page" : undefined}
          className={`rounded-lg px-5 py-2 text-sm font-semibold transition-colors ${
            tab === "homex" ? "bg-[#18222c] text-white" : "text-[#18222c]"
          }`}
        >
          HeyHomex Agent
        </Link>
      </nav>

      <form
        action={basePath}
        className="flex max-w-2xl flex-col gap-3 sm:flex-row"
      >
        <input type="hidden" name="tab" value={tab} />
        <label className="relative flex-1">
          <span className="sr-only">Search agents</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-[#596a78]" />
          <input
            name="q"
            defaultValue={search}
            placeholder="Search agents"
            className="filter-control !pl-12"
          />
        </label>
        <button
          type="submit"
          className="rounded-xl bg-[#18222c] px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-[#2c3e50]"
        >
          Search agents
        </button>
      </form>

      <section className="rounded-3xl border border-[#e4e8eb] bg-white p-4 sm:p-6">
        <div className="mb-5">
          <h2 className="text-2xl font-semibold text-[#121a22]">
            {tab === "homex" ? "HeyHomex" : "MLS"} real estate agents
          </h2>
          <p className="mt-1 text-sm text-[#74818d]">
            {meta.total} {meta.total === 1 ? "agent" : "agents"} found
            {search ? ` for “${search}”` : ""}
          </p>
        </div>

        {agents.length ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {agents.map((agent) => (
              <article
                key={agent.id}
                className="group overflow-hidden rounded-2xl border border-[#d9d9d9] bg-white p-3 transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#f1f4f6]">
                  {agent.profile_pic ? (
                    <Image
                      src={agent.profile_pic}
                      alt={agent.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <span className="grid size-full place-items-center">
                      <UserRound className="size-16 text-[#a0abb4]" />
                    </span>
                  )}
                </div>

                <div className="p-2 pt-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-lg font-bold text-[#283849]">
                          {agent.name}
                        </h3>
                        {agent.subscription_status ? (
                          <BadgeCheck
                            className="size-5 shrink-0 fill-[#18222c] text-white"
                            aria-label="Premium agent"
                          />
                        ) : null}
                      </div>
                      <p className="mt-1 truncate text-sm text-[#74818d]">
                        {agent.profession ?? "Real estate professional"}
                      </p>
                    </div>
                    {agent.subscription_status ? (
                      <span className="shrink-0 rounded-full bg-[#18222c] px-3 py-1 text-[11px] font-bold text-white">
                        Premium
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-[#f3f5f6] p-3">
                      <Building2 className="size-4" />
                      <p className="mt-2 font-bold">{agent.property_count}</p>
                      <p className="text-xs text-[#7d8994]">Listings</p>
                    </div>
                    <div className="rounded-xl bg-[#f3f5f6] p-3">
                      <UsersRound className="size-4" />
                      <p className="mt-2 font-bold">{agent.lead_count}</p>
                      <p className="text-xs text-[#7d8994]">Inquiries</p>
                    </div>
                  </div>

                  <Link
                    href={`/${persona}/agent/${agent.id}?${returnQuery}`}
                    className="mt-4 block rounded-xl bg-[#18222c] px-4 py-3 text-center text-sm font-bold text-white transition-colors hover:bg-[#2c3e50]"
                  >
                    View agent profile
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-panel">
            <UsersRound className="mx-auto size-12 text-[#aab4bc]" />
            <p className="mt-3 font-semibold text-[#4f5e6b]">No agents found</p>
            <p className="mt-1 text-sm">Try a different name or agent type.</p>
          </div>
        )}

        {meta.last_page > 1 ? (
          <nav
            aria-label="Agent directory pagination"
            className="mt-6 flex items-center justify-center gap-2"
          >
            {page > 1 ? (
              <Link
                href={hrefFor({ page: page - 1 })}
                className="pagination-link"
              >
                Previous
              </Link>
            ) : null}
            <span className="px-3 text-sm font-semibold text-[#607180]">
              Page {meta.current_page} of {meta.last_page}
            </span>
            {page < meta.last_page ? (
              <Link
                href={hrefFor({ page: page + 1 })}
                className="pagination-link"
              >
                Next
              </Link>
            ) : null}
          </nav>
        ) : null}
      </section>
    </div>
  );
}
