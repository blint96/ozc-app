"use client";

import { useState } from "react";
import { houseState, type HouseOccupancy } from "@/domain/map";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/utils";
import { ReservationBox, type ReservationContext } from "./ReservationBox";
import type { MapHouse } from "./types";
import { UserRound } from "lucide-react";

const STATE_BADGE = {
  free: <Badge variant="green">wolny</Badge>,
  under: <Badge variant="orange">poniżej minimum osób</Badge>,
  partial: <Badge variant="yellow">częściowo zajęty</Badge>,
  full: <Badge variant="red">pełny</Badge>,
  inactive: <Badge>niedostępny</Badge>,
};

/** REQ-MAP-022: nazwa, zdjęcia, opis, cena, sloty, lista nicków (+ „wolne”), „Rezerwuj”. */
export function HouseDetails({
  house,
  occupancy,
  reservation,
  onChanged,
}: {
  house: MapHouse;
  occupancy: HouseOccupancy | undefined;
  reservation: ReservationContext;
  onChanged: () => void;
}) {
  const o = occupancy ?? { taken: 0, capacity: house.capacity, minOccupancy: house.minOccupancy, active: house.active };
  const st = houseState(o);
  const free = Math.max(0, o.capacity - o.taken);
  const [photo, setPhoto] = useState(0);
  const price = formatPrice(house.pricePerSlot);
  return (
    <div className="space-y-4" data-testid="house-details">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-bold">{house.name}</h2>
          {STATE_BADGE[st]}
          {o.mine && <Badge variant="blue">★ Twój domek</Badge>}
        </div>
        <p className="mt-1 text-sm text-zinc-600" data-testid="house-slots">
          Wolne miejsca: <strong>{free}</strong> z {o.capacity}
          {price && <> · {price} / os.</>}
        </p>
        {o.minOccupancy != null && (
          <p className={st === "under" ? "mt-1 text-sm font-medium text-orange-700" : "mt-1 text-sm text-zinc-600"} data-testid="house-min">
            Minimalna liczba osób: <strong>{o.minOccupancy}</strong>
            {st === "under" && <> — brakuje jeszcze {o.minOccupancy - o.taken}</>}
          </p>
        )}
      </div>
      {house.photos.length > 0 && (
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={house.photos[photo]} alt={`${house.name} — zdjęcie ${photo + 1}`} className="aspect-[4/3] w-full rounded-lg object-cover" />
          {house.photos.length > 1 && (
            <div className="mt-2 flex gap-2 overflow-x-auto">
              {house.photos.map((p, i) => (
                <button key={p} type="button" onClick={() => setPhoto(i)} className={`h-12 w-16 shrink-0 overflow-hidden rounded border-2 cursor-pointer ${i === photo ? "border-primary" : "border-transparent"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {house.description && <p className="whitespace-pre-line text-sm text-zinc-700">{house.description}</p>}
      <div>
        <h3 className="mb-1.5 text-sm font-semibold">Kto jest w domku</h3>
        {o.names ? (
          <ul className="grid grid-cols-2 gap-1.5 text-sm" data-testid="house-occupants">
            {o.names.map((n, i) => (
              <li key={i} className="flex items-center gap-1.5 rounded-md bg-zinc-100 px-2 py-1">
                <UserRound className="h-3.5 w-3.5 text-zinc-500" />
                <span className="truncate">{n}</span>
              </li>
            ))}
            {Array.from({ length: free }, (_, i) => (
              <li key={`free-${i}`} className="rounded-md border border-dashed border-emerald-400 px-2 py-1 text-emerald-700">
                wolne
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-zinc-500" data-testid="occupants-hidden">
            Zajęte {o.taken} z {o.capacity}. Zaloguj się, aby zobaczyć, kto już jest w domku.
          </p>
        )}
      </div>
      <ReservationBox ctx={reservation} houseId={house.id} houseName={house.name} state={st} onChanged={onChanged} />
    </div>
  );
}
