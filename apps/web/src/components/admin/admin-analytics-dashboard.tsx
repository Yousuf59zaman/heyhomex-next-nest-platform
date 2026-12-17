"use client";

import {
  CalendarDays,
  Download,
  Eye,
  FileText,
  Home,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  WalletCards,
} from "lucide-react";
import { useMemo, useState } from "react";
import type {
  AdminRecentUsersResponse,
  AdminTrendResponse,
  AdminUserCountsResponse,
  AdminUserItem,
} from "@/types/admin";

type Period = "daily" | "weekly" | "monthly";

const categoryConfig = [
  { key: "kamaaina", label: "Kama’aina", color: "#ff6666" },
  { key: "military", label: "Military", color: "#6e9ef3" },
  { key: "investor", label: "Investor", color: "#333365" },
] as const;

const requestJson = async <T,>(path: string) => {
  const response = await fetch(path, { cache: "no-store" });
  const payload = (await response.json()) as T & { message?: string };
  if (!response.ok) throw new Error(payload.message ?? "Request failed");
  return payload;
};

const downloadCsv = (users: AdminUserItem[]) => {
  const escape = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;
  const rows = [
    ["Name", "Email", "Types", "Registered", "Status"],
    ...users.map((user) => [
      user.name,
      user.email,
      user.user_type.map((role) => role.name).join(", "),
      new Date(user.created_at).toLocaleDateString(),
      user.status ? "Active" : "Inactive",
    ]),
  ];
  const blob = new Blob([rows.map((row) => row.map(escape).join(",")).join("\n")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "heyhomex-recent-registrations.csv";
  link.click();
  URL.revokeObjectURL(url);
};

function TrendChart({ trend }: { trend: AdminTrendResponse["data"] }) {
  const entries = [...trend.daily_counts].reverse();
  const max = Math.max(
    1,
    ...entries.flatMap((entry) =>
      categoryConfig.map(({ key }) => entry.counts[key].total),
    ),
  );
  const width = 760;
  const height = 270;
  const points = (key: (typeof categoryConfig)[number]["key"]) =>
    entries
      .map((entry, index) => {
        const x = entries.length < 2 ? width / 2 : (index / (entries.length - 1)) * width;
        const y = height - (entry.counts[key].total / max) * (height - 30) - 10;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");

  if (!entries.length) {
    return <div className="empty-panel mt-5">No registrations exist for this period.</div>;
  }

  return (
    <div className="mt-5">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-[270px] w-full" role="img" aria-label="New registrations trend">
        {[0, 1, 2, 3, 4].map((line) => (
          <line key={line} x1="0" x2={width} y1={(height / 4) * line} y2={(height / 4) * line} stroke="#e2e5ea" strokeWidth="1" />
        ))}
        {categoryConfig.map(({ key, color }) => (
          <polyline key={key} points={points(key)} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </svg>
      <div className="grid gap-2 text-center text-[10px] text-[#696d72]" style={{ gridTemplateColumns: `repeat(${entries.length}, minmax(0,1fr))` }}>
        {entries.map((entry) => (
          <span key={entry.date}>{new Date(entry.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
        ))}
      </div>
    </div>
  );
}

export function AdminAnalyticsDashboard({
  initialCounts,
  initialTrend,
  initialRecent,
}: {
  initialCounts: AdminUserCountsResponse;
  initialTrend: AdminTrendResponse;
  initialRecent: AdminRecentUsersResponse;
}) {
  const [counts, setCounts] = useState(initialCounts.data);
  const [trend, setTrend] = useState(initialTrend.data);
  const [recent, setRecent] = useState(initialRecent.data.data);
  const [period, setPeriod] = useState<Period>(initialTrend.data.period);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  const [hidden, setHidden] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const metrics = [
    { label: "Total Registered", value: counts.total_users, icon: Users },
    { label: "Kama’aina", value: counts.counts.kamaaina.total, icon: Home },
    { label: "Military", value: counts.counts.military.total, icon: ShieldCheck },
    { label: "Investor", value: counts.counts.investor.total, icon: WalletCards },
    { label: "Demo visits", value: "32,491", icon: Eye },
  ];

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return recent.filter((user) => {
      const matchesSearch = !needle || `${user.name} ${user.email}`.toLowerCase().includes(needle);
      const matchesRole = role === "all" || user.user_type.some(({ slug }) => slug === role);
      const matchesStatus = status === "all" || Boolean(user.status) === (status === "active");
      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [recent, role, search, status]);

  const visibleCategories = categoryConfig.filter(({ key }) => !hidden.includes(key));
  const visibleTotal = visibleCategories.reduce((total, { key }) => total + counts.counts[key].total, 0);
  let angle = 0;
  const gradient = visibleCategories.length
    ? `conic-gradient(${visibleCategories
        .map(({ key, color }) => {
          const start = angle;
          angle += visibleTotal ? (counts.counts[key].total / visibleTotal) * 360 : 0;
          return `${color} ${start}deg ${angle}deg`;
        })
        .join(",")})`
    : "#e7e9ef";

  const refresh = async (nextPeriod: Period = period) => {
    setBusy(true);
    setMessage("");
    try {
      const [countsResponse, trendResponse, recentResponse] = await Promise.all([
        requestJson<AdminUserCountsResponse>("/api/backend/admin/users-counts"),
        requestJson<AdminTrendResponse>(`/api/backend/admin/users-daily-new?period=${nextPeriod}`),
        requestJson<AdminRecentUsersResponse>("/api/backend/admin/users-recent?limit=12"),
      ]);
      setCounts(countsResponse.data);
      setTrend(trendResponse.data);
      setRecent(recentResponse.data.data);
      setPeriod(nextPeriod);
      setMessage("Live analytics refreshed.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Analytics could not be refreshed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="-mx-4 -my-5 min-h-screen bg-[#f5f7fa] pb-10 text-[#1d1f23] sm:-mx-6 lg:-mx-8">
      <section className="relative mx-auto h-[280px] max-w-[1184px] overflow-hidden bg-[#1d1f23]">
        <div className="absolute inset-0 bg-[url('/images/effect-onlight.png')] bg-cover bg-right opacity-55" />
        <div className="absolute inset-0 bg-gradient-to-r from-[rgba(29,31,35,0.95)] via-[rgba(29,31,35,0.65)] to-transparent" />
        <div className="relative z-10 flex h-full flex-col justify-center gap-6 px-5 pb-9 pt-8 sm:px-8 xl:flex-row xl:items-center xl:justify-between">
          <div className="max-w-[520px]">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9a93d7]">Administration overview</p>
            <h1 className="mt-2 text-3xl font-bold text-[#f6f7f9] sm:text-4xl">User Analytics</h1>
            <p className="mt-2 max-w-[511px] text-base leading-7 text-[#c8cbcf]">PostgreSQL-backed account analytics with a clearly labeled reviewer-only visit sample.</p>
            {message ? <p className="mt-3 text-xs font-semibold text-emerald-200" role="status">{message}</p> : null}
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={busy} onClick={() => refresh()} className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 text-sm text-white hover:bg-white/20 disabled:opacity-60">
              <RefreshCw className={`size-4 ${busy ? "animate-spin" : ""}`} /> {busy ? "Refreshing…" : "Refresh Data"}
            </button>
            <button type="button" onClick={() => downloadCsv(filtered)} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#7b61ff] px-4 text-sm font-semibold text-white hover:bg-[#6d52f5]">
              <Download className="size-4" /> Export Report
            </button>
          </div>
        </div>
      </section>

      <div className="relative z-20 mx-auto -mt-8 max-w-[1184px] px-4 sm:px-8">
        <section className="rounded-[10px] bg-white/95 p-4 shadow-sm" aria-label="Analytics filters">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(280px,1.45fr)_repeat(3,minmax(150px,1fr))]">
            <label className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#696d72]" /><input value={search} onChange={(event) => setSearch(event.target.value)} type="search" placeholder="Search users…" className="filter-control pl-9" /></label>
            <label className="relative"><CalendarDays className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#696d72]" /><select className="filter-control pl-9"><option>Year to Date</option><option>Last 30 Days</option><option>Last 7 Days</option></select></label>
            <select value={role} onChange={(event) => setRole(event.target.value)} className="filter-control"><option value="all">All Types</option><option value="kamaina">Kama’aina</option><option value="military">Military</option><option value="investor">Investor</option><option value="agent">Agent</option><option value="advertiser">Advertiser</option></select>
            <select value={status} onChange={(event) => setStatus(event.target.value)} className="filter-control"><option value="all">All Status</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
          </div>
        </section>

        <section className="mt-6 grid gap-[14px] sm:grid-cols-2 xl:grid-cols-5" aria-label="Analytics summary">
          {metrics.map(({ label, value, icon: Icon }) => (
            <article key={label} className="min-h-[162px] rounded-[10px] border border-[#dfe1e4] bg-[#f6f7f9] p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <span className="grid size-10 place-items-center rounded-[10px] bg-[#eaecee]"><Icon className="size-5" /></span>
              <p className="mt-4 text-sm font-medium text-[#696d72]">{label}</p>
              <p className="mt-1 text-2xl font-bold">{typeof value === "number" ? value.toLocaleString() : value}</p>
            </article>
          ))}
        </section>

        <section className="mt-6 grid gap-4 xl:grid-cols-[minmax(0,2fr)_364px]">
          <article className="min-w-0 rounded-2xl bg-[#f5f7fa] p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div><h2 className="text-lg font-semibold">Registration Trends</h2><p className="text-sm text-[#4f545f]">{period[0].toUpperCase() + period.slice(1)} new users joined across categories</p></div>
              <div className="inline-flex w-fit rounded-[14px] bg-[#e7e9ef] p-1">
                {(["daily", "weekly", "monthly"] as Period[]).map((item) => <button key={item} type="button" disabled={busy} onClick={() => refresh(item)} className={`h-7 rounded px-3 text-[10px] font-bold uppercase ${period === item ? "bg-[#f5f7fa] shadow-sm" : "text-[#4f545f]"}`}>{item}</button>)}
              </div>
            </div>
            <TrendChart trend={trend} />
          </article>

          <article className="rounded-2xl bg-[#f5f7fa] p-6 shadow-sm">
            <h2 className="text-lg font-semibold">Users by Category</h2><p className="text-sm text-[#4f545f]">Overall distribution of user types</p>
            <div className="relative mx-auto mt-6 grid size-52 place-items-center rounded-full" style={{ background: gradient }}>
              <div className="grid size-32 place-items-center rounded-full bg-[#f5f7fa] text-center"><div><p className="text-2xl font-bold">{counts.total_users.toLocaleString()}</p><p className="text-[10px] font-semibold uppercase text-[#4f545f]">Total users</p></div></div>
            </div>
            <div className="mt-5 divide-y divide-[#d9dce3]">
              {categoryConfig.map(({ key, label, color }) => <button key={key} type="button" onClick={() => setHidden((items) => items.includes(key) ? items.filter((item) => item !== key) : [...items, key])} className={`grid w-full grid-cols-[1fr_auto_auto] items-center gap-3 py-3 text-left text-xs ${hidden.includes(key) ? "opacity-40" : ""}`}><span className="flex items-center gap-2 font-medium"><span className="size-2.5 rounded-full" style={{ backgroundColor: color }} />{label}</span><span>{counts.counts[key].total.toLocaleString()}</span><b>{counts.counts[key].percentage}%</b></button>)}
            </div>
          </article>
        </section>

        <section className="mt-6 overflow-hidden rounded-[10px] border border-[#dfe1e4] bg-[#f6f7f9] shadow-sm">
          <div className="flex flex-col gap-4 px-6 py-6 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-xl font-bold">Recent Registrations</h2><p className="mt-1 text-sm text-[#696d72]">Latest persisted users in the reviewer database</p></div><button type="button" onClick={() => downloadCsv(filtered)} className="back-link"><FileText className="size-4" /> CSV</button></div>
          <div className="overflow-x-auto"><table className="data-table"><thead><tr><th>User</th><th>Type</th><th>Date</th><th>Status</th></tr></thead><tbody>{filtered.map((user) => <tr key={user.id}><td><span className="font-bold">{user.name}</span><span className="block text-xs text-[#798691]">{user.email}</span></td><td><div className="flex flex-wrap gap-1">{user.user_type.map((item) => <span key={item.slug} className="status-badge">{item.name.toLowerCase()}</span>)}</div></td><td>{new Date(user.created_at).toLocaleDateString()}</td><td><span className={`status-badge ${user.status ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{user.status ? "Active" : "Inactive"}</span></td></tr>)}</tbody></table>{filtered.length === 0 ? <div className="empty-panel m-5">No registrations match these filters.</div> : null}</div>
        </section>
      </div>
    </main>
  );
}
