"use client";

import {
  CalendarDays,
  Check,
  CreditCard,
  Edit3,
  Eye,
  LoaderCircle,
  MapPin,
  Megaphone,
  MousePointerClick,
  Pause,
  Play,
  Plus,
  ReceiptText,
  Search,
  Trash2,
  Video,
  WalletCards,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  AdvertisementAttachedPlacement,
  AdvertisementAttachedVideo,
  AdvertisementItem,
  AdvertisementLedgerItem,
  AdvertisementListResponse,
  AdvertisementPlacement,
  AdvertisementVideoOption,
} from "@/types/workspace";

type Modal =
  "campaign" | "placements" | "videos" | "deposit" | "ledger" | "delete" | null;

interface CampaignFormState {
  title: string;
  description: string;
  type: 1 | 2;
  media_url: string;
  redirect_url: string;
  charge_for_impression: boolean;
  charge_for_click: boolean;
  starts_at: string;
  ends_at: string;
  placement_id: string;
}

interface LedgerResponse {
  status: string;
  data: { data: AdvertisementLedgerItem[] };
}

const dateInput = (value: string | Date) =>
  new Date(value).toISOString().slice(0, 10);

const displayUtcDate = (value: string | Date) =>
  new Date(value).toLocaleDateString(undefined, { timeZone: "UTC" });

const futureDate = (days: number) => {
  const value = new Date();
  value.setUTCDate(value.getUTCDate() + days);
  return dateInput(value);
};

const emptyForm = (placementId = ""): CampaignFormState => ({
  title: "",
  description: "",
  type: 1,
  media_url: "/images/ads/mortgage-financing.jpg",
  redirect_url: "https://heyhomex.example/financing",
  charge_for_impression: true,
  charge_for_click: true,
  starts_at: futureDate(1),
  ends_at: futureDate(31),
  placement_id: placementId,
});

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(
    `/api/backend/advertiser/advertisements${path}`,
    {
      ...init,
      headers: {
        ...(init?.body ? { "content-type": "application/json" } : {}),
        ...init?.headers,
      },
    },
  );
  const payload = (await response.json().catch(() => null)) as
    (T & { message?: string | string[] }) | null;
  if (!response.ok || !payload) {
    const message = Array.isArray(payload?.message)
      ? payload.message.join(" ")
      : payload?.message;
    throw new Error(message || "The campaign request could not be completed.");
  }
  return payload;
}

export function AdvertiserCampaignManager() {
  const [items, setItems] = useState<AdvertisementItem[]>([]);
  const [placements, setPlacements] = useState<AdvertisementPlacement[]>([]);
  const [videoOptions, setVideoOptions] = useState<AdvertisementVideoOption[]>(
    [],
  );
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [modal, setModal] = useState<Modal>(null);
  const [selected, setSelected] = useState<AdvertisementItem | null>(null);
  const [form, setForm] = useState<CampaignFormState>(emptyForm());
  const [placementDraft, setPlacementDraft] = useState<
    AdvertisementAttachedPlacement[]
  >([]);
  const [videoDraft, setVideoDraft] = useState<AdvertisementAttachedVideo[]>(
    [],
  );
  const [videoSearch, setVideoSearch] = useState("");
  const [depositAmount, setDepositAmount] = useState("25.00");
  const [ledgers, setLedgers] = useState<AdvertisementLedgerItem[]>([]);
  const [ledgerType, setLedgerType] = useState("");
  const [ledgerAction, setLedgerAction] = useState("");

  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        length: "8",
      });
      if (search) params.set("title", search);
      const response = await api<AdvertisementListResponse>(
        `/list?${params.toString()}`,
      );
      setItems(response.data.data);
      setTotal(response.data.meta.total);
      setLastPage(response.data.meta.last_page);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Campaigns could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  const loadPlacements = useCallback(async () => {
    const response = await api<{
      data: { data: AdvertisementPlacement[] };
    }>("/ads-places/list");
    setPlacements(response.data.data);
    return response.data.data;
  }, []);

  const loadVideos = useCallback(async (query = "") => {
    const suffix = query.trim()
      ? `?search=${encodeURIComponent(query.trim())}`
      : "";
    const response = await api<{ data: AdvertisementVideoOption[] }>(
      `/videos/list${suffix}`,
    );
    setVideoOptions(response.data);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadCampaigns(), 0);
    return () => window.clearTimeout(timer);
  }, [loadCampaigns]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void Promise.all([loadPlacements(), loadVideos()]).catch((loadError) => {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Campaign reference data could not be loaded.",
        );
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadPlacements, loadVideos]);

  const metrics = useMemo(
    () => ({
      active: items.filter((item) => item.status === 1).length,
      pending: items.filter((item) => item.approved_admin_status === 0).length,
      balance: items.reduce((sum, item) => sum + item.remaining_balance, 0),
      clicks: items.reduce((sum, item) => sum + item.total_clicks, 0),
    }),
    [items],
  );

  const closeModal = () => {
    if (busy) return;
    setModal(null);
    setSelected(null);
    setError("");
  };

  const newCampaign = async () => {
    let available = placements;
    if (!available.length) {
      try {
        available = await loadPlacements();
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "No placement available.",
        );
        return;
      }
    }
    setSelected(null);
    setForm(emptyForm(available[0]?.id));
    setModal("campaign");
  };

  const editCampaign = (item: AdvertisementItem) => {
    if (item.approved_admin_status === 2) return;
    setSelected(item);
    setForm({
      title: item.title,
      description: item.description,
      type: item.type,
      media_url: item.media_url,
      redirect_url: item.redirect_url,
      charge_for_impression: item.charge_for_impression,
      charge_for_click: item.charge_for_click,
      starts_at: dateInput(item.starts_at),
      ends_at: dateInput(item.ends_at),
      placement_id: item.placement.id,
    });
    setModal("campaign");
  };

  const saveCampaign = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const path = selected ? `/${selected.id}/update` : "/store";
      const response = await api<{ message?: string }>(path, {
        method: "POST",
        body: JSON.stringify({
          ...form,
          ...(selected ? { _method: "PATCH" } : {}),
        }),
      });
      setNotice(response.message || "Campaign saved.");
      setModal(null);
      setSelected(null);
      setPage(1);
      await loadCampaigns();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Campaign could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  };

  const toggleCampaign = async (item: AdvertisementItem) => {
    setBusy(true);
    setError("");
    try {
      const response = await api<{ message?: string }>(
        `/${item.id}/toggle-status`,
        {
          method: "POST",
        },
      );
      setNotice(response.message || "Campaign status updated.");
      await loadCampaigns();
    } catch (toggleError) {
      setError(
        toggleError instanceof Error
          ? toggleError.message
          : "Status could not be updated.",
      );
    } finally {
      setBusy(false);
    }
  };

  const openPlacements = (item: AdvertisementItem) => {
    if (item.approved_admin_status === 2) return;
    setSelected(item);
    setPlacementDraft(item.ads_places.map((place) => ({ ...place })));
    setModal("placements");
  };

  const togglePlacementDraft = (placement: AdvertisementPlacement) => {
    setPlacementDraft((current) => {
      const exists = current.some((item) => item.id === placement.id);
      if (exists) return current.filter((item) => item.id !== placement.id);
      return [
        ...current,
        {
          ...placement,
          ads_place_id: placement.id,
          display_order: current.length + 1,
          is_active: true,
        },
      ];
    });
  };

  const savePlacements = async () => {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      await api(`/${selected.id}/attach-place`, {
        method: "POST",
        body: JSON.stringify({
          ads_places: placementDraft.map((item) => ({
            ads_place_id: item.id,
            display_order: item.display_order,
            is_active: item.is_active,
          })),
        }),
      });
      setNotice("Campaign placements updated.");
      setModal(null);
      setSelected(null);
      await loadCampaigns();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Placements could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  };

  const openVideos = (item: AdvertisementItem) => {
    if (item.approved_admin_status === 2) return;
    setSelected(item);
    setVideoDraft(item.videos.map((video) => ({ ...video })));
    setVideoSearch("");
    setModal("videos");
  };

  const toggleVideoDraft = (video: AdvertisementVideoOption) => {
    setVideoDraft((current) => {
      const exists = current.some((item) => item.id === video.id);
      if (exists) return current.filter((item) => item.id !== video.id);
      return [
        ...current,
        {
          id: video.id,
          title: video.title,
          video_image: video.video_image,
          video_url: video.video_url,
          duration: video.duration,
          display_time: 10,
          display_order: current.length + 1,
          is_active: true,
        },
      ];
    });
  };

  const saveVideos = async () => {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      await api(`/${selected.id}/attach-video`, {
        method: "POST",
        body: JSON.stringify({
          videos: videoDraft.map((item) => ({
            video_id: item.id,
            display_time: item.display_time,
            display_order: item.display_order,
            is_active: item.is_active,
          })),
        }),
      });
      setNotice("Campaign videos updated.");
      setModal(null);
      setSelected(null);
      await loadCampaigns();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Videos could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  };

  const openDeposit = (item: AdvertisementItem) => {
    setSelected(item);
    setDepositAmount("25.00");
    setModal("deposit");
  };

  const deposit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const response = await api<{ message?: string }>(
        `/${selected.id}/deposit`,
        {
          method: "POST",
          body: JSON.stringify({ amount: Number(depositAmount) }),
        },
      );
      setNotice(response.message || "Funds recorded.");
      setModal(null);
      setSelected(null);
      await loadCampaigns();
    } catch (depositError) {
      setError(
        depositError instanceof Error
          ? depositError.message
          : "Funds could not be recorded.",
      );
    } finally {
      setBusy(false);
    }
  };

  const loadLedger = async (
    item: AdvertisementItem,
    type = ledgerType,
    action = ledgerAction,
  ) => {
    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: "1", length: "100" });
      if (type) params.set("type", type);
      if (action) params.set("action", action);
      const response = await api<LedgerResponse>(
        `/${item.id}/ledgers?${params.toString()}`,
      );
      setLedgers(response.data.data);
    } catch (ledgerError) {
      setError(
        ledgerError instanceof Error
          ? ledgerError.message
          : "Ledger could not be loaded.",
      );
    } finally {
      setBusy(false);
    }
  };

  const openLedger = (item: AdvertisementItem) => {
    setSelected(item);
    setLedgers([]);
    setLedgerType("");
    setLedgerAction("");
    setModal("ledger");
    void loadLedger(item, "", "");
  };

  const deleteCampaign = async () => {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      await api(`/${selected.id}/delete`, {
        method: "POST",
        body: JSON.stringify({ _method: "DELETE" }),
      });
      setNotice("Campaign deleted.");
      setModal(null);
      setSelected(null);
      if (items.length === 1 && page > 1) setPage((value) => value - 1);
      else await loadCampaigns();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Campaign could not be deleted.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1500px] space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="section-eyebrow">Campaign management</p>
          <h1 className="mt-1 flex items-center gap-3 text-3xl font-bold">
            <span className="grid size-10 place-items-center rounded-xl bg-[#18222c] text-white">
              <Megaphone className="size-5" />
            </span>
            My Advertisements
          </h1>
          <p className="mt-2 text-sm text-[#74818d]">
            Create campaigns, manage placements and videos, fund balances, and
            review every transaction.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void newCampaign()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#18222c] px-5 py-3 text-sm font-bold text-white"
        >
          <Plus className="size-4" /> New Campaign
        </button>
      </header>

      <section
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Campaign summary"
      >
        <Metric icon={<Megaphone />} label="Campaigns" value={String(total)} />
        <Metric
          icon={<Play />}
          label="Active on page"
          value={String(metrics.active)}
        />
        <Metric
          icon={<WalletCards />}
          label="Visible balance"
          value={`$${metrics.balance.toFixed(2)}`}
        />
        <Metric
          icon={<MousePointerClick />}
          label="Visible clicks"
          value={String(metrics.clicks)}
        />
      </section>

      <section className="rounded-2xl border border-[#dfe5e9] bg-white p-4 shadow-sm">
        <form
          className="flex flex-col gap-3 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setSearch(searchDraft.trim());
          }}
        >
          <label className="relative flex-1">
            <span className="sr-only">Search campaigns</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7c8994]" />
            <input
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              className="filter-control pl-9"
              placeholder="Search campaigns…"
            />
          </label>
          <button
            type="submit"
            className="rounded-xl bg-[#18222c] px-5 py-2.5 text-sm font-bold text-white"
          >
            Search
          </button>
          {search ? (
            <button
              type="button"
              className="pagination-link"
              onClick={() => {
                setSearchDraft("");
                setSearch("");
                setPage(1);
              }}
            >
              Clear
            </button>
          ) : null}
        </form>
      </section>

      {notice ? (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss success message"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}
      {error && !modal ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700"
        >
          {error}
        </div>
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-[#dfe5e9] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#edf0f2] px-5 py-4">
          <h2 className="font-bold">All Campaigns</h2>
          <span className="text-xs text-[#7a8792]">{total} total</span>
        </div>
        {loading ? (
          <div className="grid min-h-64 place-items-center text-sm text-[#73808c]">
            <LoaderCircle className="mb-3 size-6 animate-spin" /> Loading
            campaigns…
          </div>
        ) : items.length === 0 ? (
          <div className="grid min-h-64 place-items-center p-8 text-center">
            <div>
              <Megaphone className="mx-auto size-10 text-[#b4bdc4]" />
              <h3 className="mt-3 font-bold">No campaigns found</h3>
              <p className="mt-1 text-sm text-[#74818d]">
                Create your first advertisement or clear the search filter.
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[1120px] w-full text-left text-sm">
              <thead className="bg-[#f7f8f9] text-xs uppercase tracking-wide text-[#71808c]">
                <tr>
                  <th className="px-5 py-3">Campaign</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Engagement</th>
                  <th className="px-4 py-3">Rates</th>
                  <th className="px-4 py-3">Balance</th>
                  <th className="px-4 py-3">Schedule</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <CampaignRow
                    key={item.id}
                    item={item}
                    busy={busy}
                    onToggle={() => void toggleCampaign(item)}
                    onEdit={() => editCampaign(item)}
                    onPlacements={() => openPlacements(item)}
                    onVideos={() => openVideos(item)}
                    onDeposit={() => openDeposit(item)}
                    onLedger={() => openLedger(item)}
                    onDelete={() => {
                      setSelected(item);
                      setModal("delete");
                    }}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-[#edf0f2] px-5 py-4">
          <span className="text-xs text-[#778590]">
            Page {page} of {lastPage}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((value) => value - 1)}
              className="pagination-link disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= lastPage || loading}
              onClick={() => setPage((value) => value + 1)}
              className="pagination-link disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {modal === "campaign" ? (
        <DialogShell
          title={selected ? "Edit campaign" : "Create campaign"}
          description="Campaign changes require admin approval before activation."
          onClose={closeModal}
        >
          <form className="grid gap-4" onSubmit={saveCampaign}>
            <Field label="Campaign title">
              <input
                required
                maxLength={160}
                className="filter-control"
                value={form.title}
                onChange={(event) =>
                  setForm((value) => ({ ...value, title: event.target.value }))
                }
              />
            </Field>
            <Field label="Description">
              <textarea
                maxLength={2000}
                className="filter-control min-h-24 resize-y"
                value={form.description}
                onChange={(event) =>
                  setForm((value) => ({
                    ...value,
                    description: event.target.value,
                  }))
                }
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Media type">
                <select
                  className="filter-control"
                  value={form.type}
                  onChange={(event) =>
                    setForm((value) => ({
                      ...value,
                      type: Number(event.target.value) as 1 | 2,
                    }))
                  }
                >
                  <option value={1}>Image</option>
                  <option value={2}>Video</option>
                </select>
              </Field>
              <Field label="Primary placement">
                <select
                  required
                  className="filter-control"
                  value={form.placement_id}
                  onChange={(event) =>
                    setForm((value) => ({
                      ...value,
                      placement_id: event.target.value,
                    }))
                  }
                >
                  <option value="">Select placement</option>
                  {placements.map((placement) => (
                    <option key={placement.id} value={placement.id}>
                      {placement.name} ({placement.width}×{placement.height})
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Media URL or local asset path">
              <input
                required
                className="filter-control"
                value={form.media_url}
                onChange={(event) =>
                  setForm((value) => ({
                    ...value,
                    media_url: event.target.value,
                  }))
                }
                placeholder="https://… or /images/…"
              />
            </Field>
            <Field label="Destination URL">
              <input
                required
                type="url"
                className="filter-control"
                value={form.redirect_url}
                onChange={(event) =>
                  setForm((value) => ({
                    ...value,
                    redirect_url: event.target.value,
                  }))
                }
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Starts">
                <input
                  required
                  type="date"
                  className="filter-control"
                  value={form.starts_at}
                  onChange={(event) =>
                    setForm((value) => ({
                      ...value,
                      starts_at: event.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="Ends">
                <input
                  required
                  type="date"
                  min={form.starts_at}
                  className="filter-control"
                  value={form.ends_at}
                  onChange={(event) =>
                    setForm((value) => ({
                      ...value,
                      ends_at: event.target.value,
                    }))
                  }
                />
              </Field>
            </div>
            <div className="grid gap-3 rounded-xl bg-[#f5f7f8] p-4 sm:grid-cols-2">
              <CheckField
                label="Charge for impressions"
                checked={form.charge_for_impression}
                onChange={(checked) =>
                  setForm((value) => ({
                    ...value,
                    charge_for_impression: checked,
                  }))
                }
              />
              <CheckField
                label="Charge for clicks"
                checked={form.charge_for_click}
                onChange={(checked) =>
                  setForm((value) => ({ ...value, charge_for_click: checked }))
                }
              />
            </div>
            <ModalError value={error} />
            <ModalActions
              busy={busy}
              onCancel={closeModal}
              submitLabel={selected ? "Save changes" : "Create campaign"}
            />
          </form>
        </DialogShell>
      ) : null}

      {modal === "placements" && selected ? (
        <DialogShell
          title="Manage ad placements"
          description={selected.title}
          onClose={closeModal}
          wide
        >
          <div className="space-y-3">
            {placements.map((placement) => {
              const attached = placementDraft.find(
                (item) => item.id === placement.id,
              );
              return (
                <div
                  key={placement.id}
                  className={`rounded-xl border p-4 ${attached ? "border-[#6a57dd] bg-[#f5f2ff]" : "border-[#dfe5e9]"}`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      onClick={() => togglePlacementDraft(placement)}
                      className={`grid size-6 shrink-0 place-items-center rounded border ${attached ? "border-[#6852dd] bg-[#6852dd] text-white" : "border-[#bbc4cb]"}`}
                      aria-label={`${attached ? "Detach" : "Attach"} ${placement.name}`}
                    >
                      {attached ? <Check className="size-4" /> : null}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold">{placement.name}</p>
                      <p className="text-xs text-[#75828d]">
                        {placement.slug} · {placement.width}×{placement.height}
                      </p>
                    </div>
                    {attached ? (
                      <>
                        <label className="text-xs font-semibold">
                          Order
                          <input
                            type="number"
                            min={1}
                            className="filter-control mt-1 w-24"
                            value={attached.display_order}
                            onChange={(event) =>
                              setPlacementDraft((current) =>
                                current.map((item) =>
                                  item.id === placement.id
                                    ? {
                                        ...item,
                                        display_order: Number(
                                          event.target.value,
                                        ),
                                      }
                                    : item,
                                ),
                              )
                            }
                          />
                        </label>
                        <CheckField
                          label="Active"
                          checked={attached.is_active}
                          onChange={(checked) =>
                            setPlacementDraft((current) =>
                              current.map((item) =>
                                item.id === placement.id
                                  ? { ...item, is_active: checked }
                                  : item,
                              ),
                            )
                          }
                        />
                      </>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
          <ModalError value={error} />
          <ModalActions
            busy={busy}
            onCancel={closeModal}
            onAction={() => void savePlacements()}
            submitLabel="Save placements"
          />
        </DialogShell>
      ) : null}

      {modal === "videos" && selected ? (
        <DialogShell
          title="Attach videos to advertisement"
          description={selected.title}
          onClose={closeModal}
          wide
        >
          <form
            className="mb-4 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void loadVideos(videoSearch);
            }}
          >
            <label className="relative flex-1">
              <span className="sr-only">Search videos</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#788590]" />
              <input
                className="filter-control pl-9"
                value={videoSearch}
                onChange={(event) => setVideoSearch(event.target.value)}
                placeholder="Search title or address…"
              />
            </label>
            <button
              type="submit"
              className="rounded-xl bg-[#18222c] px-4 text-sm font-bold text-white"
            >
              Search
            </button>
          </form>
          <p className="mb-4 rounded-xl bg-blue-50 p-3 text-sm font-semibold text-blue-800">
            {videoDraft.length} video(s) selected
          </p>
          <div className="max-h-[55vh] space-y-3 overflow-y-auto pr-1">
            {videoOptions.length ? (
              videoOptions.map((video) => {
                const attached = videoDraft.find(
                  (item) => item.id === video.id,
                );
                return (
                  <div
                    key={video.id}
                    className={`rounded-xl border p-4 ${attached ? "border-blue-400 bg-blue-50" : "border-[#dfe5e9]"}`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => toggleVideoDraft(video)}
                        className={`grid size-6 shrink-0 place-items-center rounded border ${attached ? "border-blue-600 bg-blue-600 text-white" : "border-[#bbc4cb]"}`}
                        aria-label={`${attached ? "Detach" : "Attach"} ${video.title}`}
                      >
                        {attached ? <Check className="size-4" /> : null}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">{video.title}</p>
                        <p className="mt-1 text-xs text-[#73808c]">
                          {video.channel.name} ·{" "}
                          {video.duration || "Duration unavailable"} ·{" "}
                          {video.address || "No location"}
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs text-[#85919a]">
                          {video.description}
                        </p>
                      </div>
                      {attached ? (
                        <div className="grid grid-cols-2 gap-2 sm:w-52">
                          <label className="text-xs font-semibold">
                            Seconds
                            <input
                              type="number"
                              min={1}
                              max={60}
                              className="filter-control mt-1"
                              value={attached.display_time}
                              onChange={(event) =>
                                setVideoDraft((current) =>
                                  current.map((item) =>
                                    item.id === video.id
                                      ? {
                                          ...item,
                                          display_time: Number(
                                            event.target.value,
                                          ),
                                        }
                                      : item,
                                  ),
                                )
                              }
                            />
                          </label>
                          <label className="text-xs font-semibold">
                            Order
                            <input
                              type="number"
                              min={1}
                              className="filter-control mt-1"
                              value={attached.display_order}
                              onChange={(event) =>
                                setVideoDraft((current) =>
                                  current.map((item) =>
                                    item.id === video.id
                                      ? {
                                          ...item,
                                          display_order: Number(
                                            event.target.value,
                                          ),
                                        }
                                      : item,
                                  ),
                                )
                              }
                            />
                          </label>
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="py-10 text-center text-sm text-[#74818d]">
                No videos match the current search.
              </p>
            )}
          </div>
          <ModalError value={error} />
          <ModalActions
            busy={busy}
            onCancel={closeModal}
            onAction={() => void saveVideos()}
            submitLabel="Save attachments"
          />
        </DialogShell>
      ) : null}

      {modal === "deposit" && selected ? (
        <DialogShell
          title="Add campaign funds"
          description={selected.title}
          onClose={closeModal}
        >
          <form className="space-y-5" onSubmit={deposit}>
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                Current balance
              </p>
              <p className="mt-1 text-2xl font-bold text-blue-950">
                ${selected.remaining_balance.toFixed(2)}
              </p>
            </div>
            <Field label="Amount to add (USD)">
              <input
                required
                type="number"
                min={1}
                max={100000}
                step="0.01"
                className="filter-control"
                value={depositAmount}
                onChange={(event) => setDepositAmount(event.target.value)}
              />
            </Field>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
              <p className="flex items-center gap-2 font-bold">
                <CreditCard className="size-4" /> Reviewer-safe payment
              </p>
              <p className="mt-1">
                The balance and invoice record will be persisted in PostgreSQL.
                No card details are requested and no external charge is made.
              </p>
            </div>
            <ModalError value={error} />
            <ModalActions
              busy={busy}
              onCancel={closeModal}
              submitLabel="Record funds"
            />
          </form>
        </DialogShell>
      ) : null}

      {modal === "ledger" && selected ? (
        <DialogShell
          title="Transaction ledger"
          description={`${selected.title} · Balance $${selected.remaining_balance.toFixed(2)}`}
          onClose={closeModal}
          wide
        >
          <div className="mb-4 grid gap-3 rounded-xl bg-[#f5f7f8] p-4 sm:grid-cols-[1fr_1fr_auto]">
            <Field label="Type">
              <select
                className="filter-control"
                value={ledgerType}
                onChange={(event) => setLedgerType(event.target.value)}
              >
                <option value="">All types</option>
                <option value="credit">Credit</option>
                <option value="debit">Debit</option>
              </select>
            </Field>
            <Field label="Action">
              <select
                className="filter-control"
                value={ledgerAction}
                onChange={(event) => setLedgerAction(event.target.value)}
              >
                <option value="">All actions</option>
                <option value="deposit">Deposit</option>
                <option value="click">Click</option>
                <option value="impression">Impression</option>
              </select>
            </Field>
            <button
              type="button"
              disabled={busy}
              onClick={() => void loadLedger(selected)}
              className="self-end rounded-xl bg-[#18222c] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              Apply filters
            </button>
          </div>
          <div className="max-h-[55vh] min-w-0 max-w-full overflow-auto rounded-xl border border-[#dfe5e9]">
            <table className="min-w-[680px] w-full text-left text-sm">
              <thead className="sticky top-0 bg-[#f7f8f9] text-xs uppercase text-[#75828d]">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {busy && !ledgers.length ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center">
                      Loading ledger…
                    </td>
                  </tr>
                ) : ledgers.length ? (
                  ledgers.map((entry) => (
                    <tr key={entry.id} className="border-t border-[#edf0f2]">
                      <td className="px-4 py-3">
                        {new Date(entry.created_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`status-badge ${entry.type === 1 ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"}`}
                        >
                          {entry.type_label}
                        </span>
                      </td>
                      <td className="px-4 py-3">{entry.action_label}</td>
                      <td className="max-w-52 truncate px-4 py-3 font-mono text-xs">
                        {entry.stripe_invoice_id || "—"}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold ${entry.type === 1 ? "text-emerald-700" : "text-red-700"}`}
                      >
                        {entry.type === 1 ? "+" : "−"}${entry.amount.toFixed(5)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-12 text-center text-[#74818d]"
                    >
                      No transactions match these filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <ModalError value={error} />
          <div className="mt-5 flex justify-end">
            <button
              type="button"
              className="pagination-link"
              onClick={closeModal}
            >
              Close
            </button>
          </div>
        </DialogShell>
      ) : null}

      {modal === "delete" && selected ? (
        <DialogShell
          title="Delete campaign?"
          description={selected.title}
          onClose={closeModal}
        >
          <p className="text-sm leading-6 text-[#667581]">
            This removes the campaign from advertiser and admin lists while
            retaining a soft-deleted audit record.
          </p>
          <ModalError value={error} />
          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={closeModal}
              className="pagination-link"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void deleteCampaign()}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              {busy ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Trash2 className="size-4" />
              )}{" "}
              Delete campaign
            </button>
          </div>
        </DialogShell>
      ) : null}
    </div>
  );
}

function CampaignRow({
  item,
  busy,
  onToggle,
  onEdit,
  onPlacements,
  onVideos,
  onDeposit,
  onLedger,
  onDelete,
}: {
  item: AdvertisementItem;
  busy: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onPlacements: () => void;
  onVideos: () => void;
  onDeposit: () => void;
  onLedger: () => void;
  onDelete: () => void;
}) {
  const denied = item.approved_admin_status === 2;
  const approved = item.approved_admin_status === 1;
  return (
    <tr className="border-t border-[#edf0f2] align-middle hover:bg-[#fafbfb]">
      <td className="px-5 py-4">
        <div className="flex items-center gap-3">
          <div
            className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#e8ecef] bg-cover bg-center"
            style={
              item.type === 1
                ? {
                    backgroundImage: `url(${JSON.stringify(item.media_url).slice(1, -1)})`,
                  }
                : undefined
            }
          >
            {item.type === 2 ? (
              <Video className="size-5 text-[#637480]" />
            ) : null}
          </div>
          <div className="min-w-0">
            <p className="max-w-52 truncate font-bold">{item.title}</p>
            <p className="mt-1 text-xs text-[#798691]">
              {item.placement.name} · {item.ads_places.length} place(s) ·{" "}
              {item.videos.length} video(s)
            </p>
          </div>
        </div>
      </td>
      <td className="px-4 py-4">
        <div className="flex flex-col items-start gap-1">
          <span
            className={`status-badge ${item.status === 1 ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"}`}
          >
            {item.status_label}
          </span>
          <span
            className={`status-badge ${item.approved_admin_status === 1 ? "bg-blue-100 text-blue-800" : denied ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"}`}
          >
            {item.approved_admin_status_name}
          </span>
        </div>
      </td>
      <td className="px-4 py-4">
        <p className="flex items-center gap-1 font-bold">
          <MousePointerClick className="size-3.5" /> {item.total_clicks}
        </p>
        <p className="mt-1 flex items-center gap-1 text-xs text-[#77848f]">
          <Eye className="size-3.5" /> {item.total_impressions} impressions
        </p>
      </td>
      <td className="px-4 py-4">
        <p>${item.cpc.toFixed(2)} CPC</p>
        <p className="mt-1 text-xs text-[#77848f]">
          ${item.cpm.toFixed(2)} CPM
        </p>
      </td>
      <td className="px-4 py-4">
        <p className="font-bold">${item.remaining_balance.toFixed(2)}</p>
        <p className="mt-1 text-xs text-[#77848f]">
          ${item.budget.toFixed(2)} funded
        </p>
      </td>
      <td className="px-4 py-4">
        <p className="flex items-center gap-1 text-xs">
          <CalendarDays className="size-3.5" />{" "}
          {displayUtcDate(item.starts_at)}
        </p>
        <p className="mt-1 text-xs text-[#77848f]">
          to {displayUtcDate(item.ends_at)}
        </p>
      </td>
      <td className="px-5 py-4">
        <div className="flex justify-end gap-1">
          <Action
            label={item.status === 1 ? "Pause campaign" : "Activate campaign"}
            disabled={busy || denied || !approved}
            onClick={onToggle}
          >
            {item.status === 1 ? <Pause /> : <Play />}
          </Action>
          <Action
            label="Manage videos"
            disabled={busy || denied}
            onClick={onVideos}
          >
            <Video />
          </Action>
          <Action label="Add funds" disabled={busy} onClick={onDeposit}>
            <CreditCard />
          </Action>
          <Action
            label="Manage placements"
            disabled={busy || denied}
            onClick={onPlacements}
          >
            <MapPin />
          </Action>
          <Action label="View ledger" disabled={busy} onClick={onLedger}>
            <ReceiptText />
          </Action>
          <Action
            label="Edit campaign"
            disabled={busy || denied}
            onClick={onEdit}
          >
            <Edit3 />
          </Action>
          <Action
            label="Delete campaign"
            disabled={busy}
            onClick={onDelete}
            danger
          >
            <Trash2 />
          </Action>
        </div>
      </td>
    </tr>
  );
}

function Metric({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <article className="rounded-2xl border border-[#dfe5e9] bg-white p-5 shadow-sm">
      <span className="grid size-9 place-items-center rounded-xl bg-[#f0f2f4] text-[#516675]">
        {icon}
      </span>
      <p className="mt-4 text-2xl font-bold">{value}</p>
      <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-[#7d8993]">
        {label}
      </p>
    </article>
  );
}

function Action({
  label,
  disabled,
  onClick,
  children,
  danger = false,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`grid size-8 place-items-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-30 ${danger ? "border-red-100 text-red-600 hover:bg-red-50" : "border-[#dfe5e9] text-[#667783] hover:bg-[#f0f3f5]"}`}
    >
      {children}
    </button>
  );
}

function DialogShell({
  title,
  description,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  description: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-black/45 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="campaign-dialog-title"
        className={`my-auto min-w-0 w-full overflow-hidden rounded-2xl bg-white p-5 shadow-2xl sm:p-6 ${wide ? "max-w-4xl" : "max-w-2xl"}`}
      >
        <header className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="campaign-dialog-title" className="text-2xl font-bold">
              {title}
            </h2>
            <p className="mt-1 text-sm text-[#74818d]">{description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#dfe5e9] p-2"
            aria-label="Close dialog"
          >
            <X className="size-4" />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block text-sm font-semibold text-[#34434e]">
      {label}
      <span className="mt-1.5 block">{children}</span>
    </label>
  );
}

function CheckField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm font-semibold">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 accent-[#6752df]"
      />{" "}
      {label}
    </label>
  );
}

function ModalError({ value }: { value: string }) {
  return value ? (
    <p
      role="alert"
      className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700"
    >
      {value}
    </p>
  ) : null;
}

function ModalActions({
  busy,
  onCancel,
  submitLabel,
  onAction,
}: {
  busy: boolean;
  onCancel: () => void;
  submitLabel: string;
  onAction?: () => void;
}) {
  return (
    <div className="mt-6 flex justify-end gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={onCancel}
        className="pagination-link"
      >
        Cancel
      </button>
      <button
        type={onAction ? "button" : "submit"}
        disabled={busy}
        onClick={onAction}
        className="inline-flex items-center gap-2 rounded-xl bg-[#6752df] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
      >
        {busy ? <LoaderCircle className="size-4 animate-spin" /> : null}
        {busy ? "Saving…" : submitLabel}
      </button>
    </div>
  );
}
