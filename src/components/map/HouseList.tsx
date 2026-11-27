"use client";

import { useState } from "react";
import { houseState } from "@/domain/map";
import { Checkbox } from "@/components/ui/input";
import { formatPrice, cn } from "@/lib/utils";
import type { MapHouse, Occupancy } from "./types";

const DOT = {
  free: "bg-house-free",
  under: "bg-house-under",
  partial: "bg-house-partial",
  full: "bg-house-full",
  inactive: "bg-house-inactive",
};
const TXT = { free: "wolny", under: "poniżej minimum osób", partial: "częściowo zajęty", full: "pełny", inactive: "niedostępny" };

/** REQ-MAP-024: lista domków z filtrem „tylko z wolnymi slotami”. */
export function HouseList({
  houses,
  occupancy,
  selectedId,
  onSelect,
}: {
  houses: MapHouse[];
  occupancy: Occupancy;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const [onlyFree, setOnlyFree] = useState(false);
  const rows = houses
    .map((h) => ({ h, o: occupancy[h.id] ?? { taken: 0, capacity: h.capacity, minOccupancy: h.minOccupancy, active: h.active } }))
    .filter(({ o }) => !onlyFree || ["free", "under", "partial"].includes(houseState(o)));
  return (
    <div className="rounded-xl border border-zinc-200 bg-white" data-testid="house-list">
      <label className="flex items-center gap-2 border-b border-zinc-200 p-3 text-sm">
        <Checkbox checked={onlyFree} onChange={(e) => setOnlyFree(e.target.checked)} data-testid="only-free" />
        Tylko z wolnymi miejscami
      </label>
      <ul className="divide-y divide-zinc-100">
        {rows.map(({ h, o }) => {
          const st = houseState(o);
          const free = Math.max(0, o.capacity - o.taken);
          return (
            <li key={h.id}>
              <button
                type="button"
                onClick={() => onSelect(h.id)}
                className={cn("flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-zinc-50 cursor-pointer", selectedId === h.id && "bg-primary/5")}
                data-testid={`list-house-${h.name}`}
              >
                <span className={cn("h-3 w-3 shrink-0 rounded-full", DOT[st])} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="font-medium">
                    {o.mine && "★ "}
                    {h.name}
                  </span>
                  <span className="block text-xs text-zinc-500">
                    {TXT[st]}
                    {o.minOccupancy != null && <> · min. {o.minOccupancy} os.</>}
                    {formatPrice(h.pricePerSlot) && <> · {formatPrice(h.pricePerSlot)} / os.</>}
                  </span>
                </span>
                <span className="text-sm tabular-nums">
                  <strong>{free}</strong>/{o.capacity}
                </span>
              </button>
            </li>
          );
        })}
        {rows.length === 0 && <li className="p-4 text-sm text-zinc-500">Brak domków z wolnymi miejscami.</li>}
      </ul>
    </div>
  );
}
