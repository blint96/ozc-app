import { Prisma, type PrismaClient } from "@prisma/client";
import type { Db } from "@/server/db";
import { DomainError } from "./errors";
import { assertEventWritable } from "./guards";
import type { HouseInput, PoiInput } from "@/lib/validation";

export type Point = [number, number];

/**
 * REQ-MAP-003…006: zapis całego zestawu kształtów jedną akcją.
 * - nazwy domków unikalne w wydarzeniu (DuplicateName),
 * - nie można zmniejszyć pojemności poniżej zajętych slotów (CapacityBelowTaken, AC-MAP-002),
 * - nie można usunąć domku z aktywnymi rezerwacjami (HouseHasReservations).
 * Wiersze domków blokowane FOR UPDATE — spójność z równoległymi rezerwacjami (REQ-RES-004).
 */
export async function saveMapShapes(
  db: PrismaClient,
  eventId: string,
  input: { houses: HouseInput[]; pois: PoiInput[] },
) {
  const names = new Set<string>();
  for (const h of input.houses) {
    const key = h.name.trim().toLowerCase();
    if (names.has(key)) throw new DomainError("DuplicateName", { name: h.name });
    names.add(key);
  }

  return db.$transaction(async (tx) => {
    await assertEventWritable(tx, eventId);
    const map = await tx.siteMap.findUnique({ where: { eventId } });
    if (!map) throw new DomainError("NoMap");

    // blokada wszystkich domków wydarzenia (w kolejności id — brak deadlocków z rezerwacjami)
    const existing = await tx.$queryRaw<{ id: string; name: string; capacity: number }[]>`
      SELECT id, name, capacity FROM "House" WHERE "eventId" = ${eventId} ORDER BY id FOR UPDATE`;
    const takenRows = await tx.reservation.groupBy({
      by: ["houseId"],
      where: { eventId, status: "CONFIRMED" },
      _count: { _all: true },
    });
    const taken = new Map(takenRows.map((r) => [r.houseId, r._count._all]));
    const existingById = new Map(existing.map((h) => [h.id, h]));
    const keepIds = new Set(input.houses.filter((h) => h.id).map((h) => h.id!));

    for (const h of input.houses) {
      if (h.id && !existingById.has(h.id)) throw new DomainError("NotFound");
      const t = h.id ? (taken.get(h.id) ?? 0) : 0;
      if (h.capacity < t) throw new DomainError("CapacityBelowTaken", { taken: t, house: h.name });
      if (h.minOccupancy != null && h.minOccupancy > h.capacity) throw new DomainError("MinAboveCapacity", { house: h.name });
    }
    const toDelete = existing.filter((h) => !keepIds.has(h.id));
    for (const h of toDelete) {
      if ((taken.get(h.id) ?? 0) > 0) throw new DomainError("HouseHasReservations", { house: h.name });
    }

    if (toDelete.length) {
      // historyczne (anulowane) rezerwacje usuwanego domku też muszą zniknąć (FK)
      await tx.reservation.deleteMany({ where: { houseId: { in: toDelete.map((h) => h.id) } } });
      await tx.house.deleteMany({ where: { id: { in: toDelete.map((h) => h.id) } } });
    }
    // Zmiana nazw może chwilowo kolidować (zamiana nazw dwóch domków) — najpierw nazwy tymczasowe.
    for (const h of input.houses.filter((x) => x.id)) {
      await tx.house.update({ where: { id: h.id }, data: { name: `__tmp__${h.id}` } });
    }
    const saved = [];
    for (const [i, h] of input.houses.entries()) {
      const data = {
        name: h.name.trim(),
        capacity: h.capacity,
        minOccupancy: h.minOccupancy ?? null,
        pricePerSlot: h.pricePerSlot ?? null,
        description: h.description?.trim() || null,
        active: h.active,
        shape: h.shape as Prisma.InputJsonValue,
        sortOrder: h.sortOrder ?? i,
      };
      saved.push(
        h.id
          ? await tx.house.update({ where: { id: h.id }, data })
          : await tx.house.create({ data: { ...data, eventId } }),
      );
    }

    await tx.mapPoi.deleteMany({ where: { mapId: map.id } });
    for (const p of input.pois) {
      await tx.mapPoi.create({
        data: { mapId: map.id, label: p.label, icon: p.icon ?? null, shape: p.shape as Prisma.InputJsonValue },
      });
    }
    return saved;
  });
}

export interface HouseOccupancy {
  taken: number;
  capacity: number;
  /** REQ-MAP-010: null = brak minimum */
  minOccupancy: number | null;
  active: boolean;
  mine?: boolean;
  /** Nicki (lub podpisy rezerwacji ręcznych) — tylko dla zalogowanych (AC-MAP-005, AC-MAP-006). */
  names?: string[];
}

/** REQ-MAP-025: obłożenie domków; gość — bez nicków i bez `mine`. */
export async function getOccupancy(
  db: Db,
  eventId: string,
  viewerId: string | null,
): Promise<Record<string, HouseOccupancy>> {
  const houses = await db.house.findMany({
    where: { eventId },
    select: { id: true, capacity: true, minOccupancy: true, active: true },
  });
  const out: Record<string, HouseOccupancy> = {};
  for (const h of houses) out[h.id] = { taken: 0, capacity: h.capacity, minOccupancy: h.minOccupancy, active: h.active };
  if (viewerId) for (const h of houses) out[h.id].names = [];

  const res = await db.reservation.findMany({
    where: { eventId, status: "CONFIRMED" },
    select: { houseId: true, userId: true, contactName: true, createdAt: true, user: { select: { nickname: true } } },
    orderBy: { createdAt: "asc" },
  });
  for (const r of res) {
    const o = out[r.houseId];
    if (!o) continue;
    o.taken++;
    if (viewerId) {
      o.names!.push(r.user?.nickname ?? r.contactName ?? "Gość organizatora");
      if (r.userId === viewerId) o.mine = true;
    }
  }
  return out;
}

export type HouseState = "free" | "under" | "partial" | "full" | "inactive";

/**
 * REQ-MAP-020, REQ-MAP-027: „under” = zajęto 1…min−1 miejsc (pusty domek pozostaje „free”).
 */
export function houseState(
  o: Pick<HouseOccupancy, "taken" | "capacity" | "active"> & { minOccupancy?: number | null },
): HouseState {
  if (!o.active) return "inactive";
  if (o.taken >= o.capacity) return "full";
  if (o.taken > 0 && o.minOccupancy != null && o.taken < o.minOccupancy) return "under";
  if (o.taken > 0) return "partial";
  return "free";
}

export function polygonCentroid(pts: Point[]): Point {
  // centroid wielokąta (dla etykiet); fallback na średnią wierzchołków
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    const f = x0 * y1 - x1 * y0;
    a += f;
    cx += (x0 + x1) * f;
    cy += (y0 + y1) * f;
  }
  if (Math.abs(a) < 1e-12) {
    return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  }
  a *= 0.5;
  return [cx / (6 * a), cy / (6 * a)];
}
