"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ExternalLink,
  LocateFixed,
  MapPin,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useMemo, useState } from "react";

export interface DiscoveryMapItem {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  markerLabel: string;
  location: { latitude: number; longitude: number } | null;
}

interface Viewport {
  centerLat: number;
  centerLng: number;
  latSpan: number;
  lngSpan: number;
}

const hawaiiViewport: Viewport = {
  centerLat: 20.75,
  centerLng: -156.6,
  latSpan: 4.1,
  lngSpan: 6.9,
};

export function DiscoveryMap({
  items,
  basePath,
  entityLabel,
}: {
  items: DiscoveryMapItem[];
  basePath: string;
  entityLabel: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initial = useMemo(
    () => viewportFromParams(searchParams) ?? viewportForItems(items),
    [items, searchParams],
  );
  const [viewport, setViewport] = useState(initial);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const bounds = boundsOf(viewport);
  const visibleItems = items.filter(
    ({ location }) =>
      location &&
      location.latitude <= bounds.top &&
      location.latitude >= bounds.bottom &&
      location.longitude >= bounds.left &&
      location.longitude <= bounds.right,
  );
  const selected = items.find(({ id }) => id === selectedId) ?? null;

  const commit = (next: Viewport) => {
    const nextBounds = boundsOf(next);
    const query = new URLSearchParams(searchParams.toString());
    query.set("view", "map");
    query.set("top_left_lat", nextBounds.top.toFixed(6));
    query.set("top_left_lng", nextBounds.left.toFixed(6));
    query.set("bottom_right_lat", nextBounds.bottom.toFixed(6));
    query.set("bottom_right_lng", nextBounds.right.toFixed(6));
    query.set("page", "1");
    setViewport(next);
    setSelectedId(null);
    router.replace(`${basePath}?${query.toString()}`, { scroll: false });
  };

  const pan = (latitude: number, longitude: number) =>
    commit({
      ...viewport,
      centerLat: clamp(
        viewport.centerLat + viewport.latSpan * latitude,
        -85,
        85,
      ),
      centerLng: clamp(
        viewport.centerLng + viewport.lngSpan * longitude,
        -179,
        179,
      ),
    });

  const zoom = (factor: number) =>
    commit({
      ...viewport,
      latSpan: clamp(viewport.latSpan * factor, 0.12, 30),
      lngSpan: clamp(viewport.lngSpan * factor, 0.2, 50),
    });

  const reset = () => {
    const query = new URLSearchParams(searchParams.toString());
    for (const key of [
      "top_left_lat",
      "top_left_lng",
      "bottom_right_lat",
      "bottom_right_lng",
      "page",
    ]) {
      query.delete(key);
    }
    query.set("view", "map");
    const next = viewportForItems(items);
    setViewport(next);
    setSelectedId(null);
    router.replace(`${basePath}?${query.toString()}`, { scroll: false });
  };

  return (
    <section className="relative min-h-[440px] overflow-hidden rounded-3xl border border-[#cddae2] bg-[radial-gradient(circle_at_32%_28%,rgba(255,255,255,.9),transparent_23%),linear-gradient(145deg,#dff4f6,#b7dbe6)] shadow-inner xl:h-full">
      <div className="pointer-events-none absolute inset-0 opacity-45 [background-image:linear-gradient(rgba(32,94,112,.16)_1px,transparent_1px),linear-gradient(90deg,rgba(32,94,112,.16)_1px,transparent_1px)] [background-size:54px_54px]" />
      <HawaiiSilhouette />

      <div className="absolute left-3 top-3 z-20 rounded-2xl border border-white/70 bg-white/90 p-2 shadow-lg backdrop-blur">
        <div className="grid grid-cols-3 gap-1">
          <span />
          <MapControl
            label="Pan north"
            onClick={() => pan(0.24, 0)}
            icon={ArrowUp}
          />
          <span />
          <MapControl
            label="Pan west"
            onClick={() => pan(0, -0.24)}
            icon={ArrowLeft}
          />
          <MapControl label="Reset map" onClick={reset} icon={LocateFixed} />
          <MapControl
            label="Pan east"
            onClick={() => pan(0, 0.24)}
            icon={ArrowRight}
          />
          <MapControl
            label="Zoom out"
            onClick={() => zoom(1.55)}
            icon={ZoomOut}
          />
          <MapControl
            label="Pan south"
            onClick={() => pan(-0.24, 0)}
            icon={ArrowDown}
          />
          <MapControl
            label="Zoom in"
            onClick={() => zoom(0.64)}
            icon={ZoomIn}
          />
        </div>
      </div>

      <div className="absolute right-3 top-3 z-20 rounded-full border border-white/70 bg-[#18222c]/90 px-3 py-2 text-xs font-bold text-white shadow-lg backdrop-blur">
        {visibleItems.length} {entityLabel} in view
      </div>

      {visibleItems.map((item) => {
        const location = item.location!;
        const left =
          ((location.longitude - bounds.left) / (bounds.right - bounds.left)) *
          100;
        const top =
          ((bounds.top - location.latitude) / (bounds.top - bounds.bottom)) *
          100;
        const selectedMarker = selectedId === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelectedId(item.id)}
            className={`absolute z-10 -translate-x-1/2 -translate-y-full rounded-full border-2 border-white px-2.5 py-1 text-[11px] font-bold shadow-lg transition hover:z-30 hover:scale-110 ${
              selectedMarker
                ? "bg-[#ff6666] text-white"
                : "bg-[#18222c] text-white"
            }`}
            style={{
              left: `${clamp(left, 4, 96)}%`,
              top: `${clamp(top, 10, 94)}%`,
            }}
            aria-label={`Show ${item.title}`}
          >
            {item.markerLabel}
            <span className="absolute left-1/2 top-full h-0 w-0 -translate-x-1/2 border-x-[5px] border-t-[7px] border-x-transparent border-t-current text-[#18222c]" />
          </button>
        );
      })}

      {selected ? (
        <article className="absolute bottom-4 left-4 right-4 z-30 rounded-2xl border border-white/70 bg-white/95 p-4 shadow-2xl backdrop-blur sm:left-auto sm:w-80">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#ffeded] text-[#df5353]">
              <MapPin className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="truncate font-bold text-[#18222c]">
                {selected.title}
              </h3>
              <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#70808c]">
                {selected.subtitle}
              </p>
              <Link
                href={selected.href}
                className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-[#d84f4f]"
              >
                Open details <ExternalLink className="size-3.5" />
              </Link>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="text-xs font-bold text-[#7b8791]"
            >
              Close
            </button>
          </div>
        </article>
      ) : null}

      <div className="absolute bottom-3 left-3 z-10 flex items-center gap-2 rounded-full bg-white/85 px-3 py-2 text-[11px] font-semibold text-[#4c6570] backdrop-blur">
        <RotateCcw className="size-3.5" /> Pan or zoom to refresh server results
      </div>
    </section>
  );
}

function MapControl({
  label,
  onClick,
  icon: Icon,
}: {
  label: string;
  onClick: () => void;
  icon: typeof ArrowUp;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid size-8 place-items-center rounded-lg text-[#405661] hover:bg-[#e8f0f3]"
    >
      <Icon className="size-4" />
    </button>
  );
}

function HawaiiSilhouette() {
  return (
    <div className="pointer-events-none absolute inset-0 text-[#75a99a]/45">
      <span className="absolute left-[20%] top-[32%] h-8 w-16 rotate-[-18deg] rounded-[60%_35%_65%_42%] bg-current" />
      <span className="absolute left-[34%] top-[42%] h-7 w-12 rotate-[-28deg] rounded-[58%_45%_65%_35%] bg-current" />
      <span className="absolute left-[47%] top-[50%] h-6 w-10 rotate-[-22deg] rounded-[60%_40%_58%_42%] bg-current" />
      <span className="absolute left-[58%] top-[57%] h-8 w-14 rotate-[-18deg] rounded-[60%_34%_65%_40%] bg-current" />
      <span className="absolute left-[72%] top-[64%] h-16 w-20 rotate-[-25deg] rounded-[64%_42%_58%_36%] bg-current" />
    </div>
  );
}

function viewportFromParams(params: {
  get(name: string): string | null;
}): Viewport | null {
  const top = numberParam(params.get("top_left_lat"));
  const left = numberParam(params.get("top_left_lng"));
  const bottom = numberParam(params.get("bottom_right_lat"));
  const right = numberParam(params.get("bottom_right_lng"));
  if (
    top === null ||
    left === null ||
    bottom === null ||
    right === null ||
    top <= bottom ||
    left >= right
  )
    return null;
  return {
    centerLat: (top + bottom) / 2,
    centerLng: (left + right) / 2,
    latSpan: top - bottom,
    lngSpan: right - left,
  };
}

function viewportForItems(items: DiscoveryMapItem[]): Viewport {
  const locations = items.flatMap(({ location }) =>
    location ? [location] : [],
  );
  if (!locations.length) return hawaiiViewport;
  const lats = locations.map(({ latitude }) => latitude);
  const lngs = locations.map(({ longitude }) => longitude);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  return {
    centerLat: (minLat + maxLat) / 2,
    centerLng: (minLng + maxLng) / 2,
    latSpan: Math.max(0.6, (maxLat - minLat) * 1.7),
    lngSpan: Math.max(0.9, (maxLng - minLng) * 1.7),
  };
}

function boundsOf(viewport: Viewport) {
  return {
    top: viewport.centerLat + viewport.latSpan / 2,
    bottom: viewport.centerLat - viewport.latSpan / 2,
    left: viewport.centerLng - viewport.lngSpan / 2,
    right: viewport.centerLng + viewport.lngSpan / 2,
  };
}

function numberParam(value: string | null) {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
