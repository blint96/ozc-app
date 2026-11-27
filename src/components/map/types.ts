import type { HouseOccupancy } from "@/domain/map";

export type Pt = [number, number];

export interface MapHouse {
  id: string;
  name: string;
  shape: Pt[];
  capacity: number;
  minOccupancy: number | null;
  active: boolean;
  description: string | null;
  pricePerSlot: number | null;
  photos: string[];
}

export interface MapPoiView {
  id: string;
  label: string;
  icon: string | null;
  shape: Pt[];
}

export interface MapImage {
  url: string;
  width: number;
  height: number;
}

export type Occupancy = Record<string, HouseOccupancy>;

/** Krótka etykieta domku: numer z nazwy („Domek 7” → „7”) albo nazwa. */
export function shortLabel(name: string): string {
  const m = name.match(/\d+[a-zA-Z]?/);
  return m ? m[0] : name.length > 8 ? name.slice(0, 7) + "…" : name;
}
