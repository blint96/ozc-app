"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { List, Map as MapIcon, X } from "lucide-react";
import { SiteMap, MapLegend } from "./SiteMap";
import { HouseDetails } from "./HouseDetails";
import { HouseList } from "./HouseList";
import type { MapHouse, MapImage, MapPoiView, Occupancy } from "./types";
import type { ReservationContext } from "./ReservationBox";
import { cn } from "@/lib/utils";

const POLL_MS = 15_000;

/** REQ-MAP-020…025: mapa + panel domku + lista + odświeżanie obłożenia. */
export function MapView({
  slug,
  image,
  houses,
  pois,
  initialOccupancy,
  reservation,
}: {
  slug: string;
  image: MapImage | null;
  houses: MapHouse[];
  pois: MapPoiView[];
  initialOccupancy: Occupancy;
  reservation: ReservationContext;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [occupancy, setOccupancy] = useState<Occupancy>(initialOccupancy);
  const [selectedId, setSelectedId] = useState<string | null>(params.get("house"));
  const [view, setView] = useState<"map" | "list">(!image || params.get("widok") === "lista" ? "list" : "map");
  const inflight = useRef(false);

  // nowe dane z serwera (router.refresh) — aktualizacja stanu w trakcie renderu, bez efektu
  const [prevInitial, setPrevInitial] = useState(initialOccupancy);
  if (prevInitial !== initialOccupancy) {
    setPrevInitial(initialOccupancy);
    setOccupancy(initialOccupancy);
  }

  const refresh = useCallback(async () => {
    if (inflight.current) return;
    inflight.current = true;
    try {
      const res = await fetch(`/api/events/${slug}/occupancy`, { cache: "no-store" });
      if (res.ok) setOccupancy(await res.json());
    } finally {
      inflight.current = false;
    }
  }, [slug]);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, POLL_MS);
    const onFocus = () => void refresh();
    const onVis = () => document.visibilityState === "visible" && void refresh();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [refresh]);

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("house", id);
    else url.searchParams.delete("house");
    window.history.replaceState(null, "", url); // REQ-MAP-022: deep link ?house=
  }, []);

  const selected = useMemo(() => houses.find((h) => h.id === selectedId) ?? null, [houses, selectedId]);

  const onChanged = useCallback(() => {
    void refresh();
    router.refresh();
  }, [refresh, router]);

  const details = selected && (
    <HouseDetails
      key={selected.id}
      house={selected}
      occupancy={occupancy[selected.id]}
      reservation={reservation}
      onChanged={onChanged}
    />
  );

  return (
    <div className="mx-auto max-w-7xl px-2 py-4 sm:px-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-2 sm:px-0">
        <MapLegend />
        {image && (
          <div className="flex rounded-lg border border-zinc-200 bg-white p-0.5 text-sm" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={view === "map"}
              onClick={() => setView("map")}
              className={cn("flex items-center gap-1 rounded-md px-3 py-1.5 cursor-pointer", view === "map" && "bg-zinc-900 text-white")}
            >
              <MapIcon className="h-4 w-4" /> Mapa
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "list"}
              onClick={() => setView("list")}
              className={cn("flex items-center gap-1 rounded-md px-3 py-1.5 cursor-pointer", view === "list" && "bg-zinc-900 text-white")}
            >
              <List className="h-4 w-4" /> Lista
            </button>
          </div>
        )}
      </div>
      <div className="flex gap-4">
        <div className="min-w-0 flex-1">
          {view === "map" && image ? (
            <SiteMap image={image} houses={houses} pois={pois} occupancy={occupancy} selectedId={selectedId} onSelect={select} className="max-h-[calc(100dvh-11rem)]" />
          ) : (
            <HouseList houses={houses} occupancy={occupancy} selectedId={selectedId} onSelect={select} />
          )}
        </div>
        {/* desktop: panel boczny */}
        {selected && (
          <aside className="hidden w-96 shrink-0 lg:block" data-testid="house-panel-desktop">
            <div className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
              <div className="flex justify-end">
                <button type="button" onClick={() => select(null)} aria-label="Zamknij" className="rounded p-1 hover:bg-zinc-100 cursor-pointer">
                  <X className="h-5 w-5" />
                </button>
              </div>
              {details}
            </div>
          </aside>
        )}
      </div>
      {/* mobile: bottom sheet (AC-MAP-004) */}
      {selected && (
        <div className="lg:hidden">
          <div className="fixed inset-0 z-40 bg-black/30" onClick={() => select(null)} aria-hidden />
          <div
            className="fixed inset-x-0 bottom-0 z-50 max-h-[80dvh] overflow-y-auto rounded-t-2xl bg-white p-4 pb-8 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-label={selected.name}
            data-testid="house-sheet"
          >
            <div className="mx-auto mb-2 h-1.5 w-12 rounded-full bg-zinc-300" />
            <div className="flex justify-end">
              <button type="button" onClick={() => select(null)} aria-label="Zamknij" className="rounded p-1 hover:bg-zinc-100 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            {details}
          </div>
        </div>
      )}
    </div>
  );
}
