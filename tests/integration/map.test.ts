import { beforeEach, describe, expect, test } from "vitest";
import { db } from "@/server/db";
import { resetDb, makeEvent, makeHouse, makeUser, SQUARE } from "./helpers";
import { saveMapShapes, getOccupancy, houseState, polygonCentroid } from "@/domain/map";
import { reserve } from "@/domain/reservations";
import { saveMapSchema } from "@/lib/validation";

const ctx = { actorId: null };
beforeEach(resetDb);

async function eventWithMap() {
  const ev = await makeEvent();
  await db.siteMap.create({ data: { eventId: ev.id, imagePath: "x.webp", width: 1000, height: 500 } });
  return ev;
}

const h = (name: string, capacity: number, extra: Record<string, unknown> = {}) => ({
  name,
  capacity,
  active: true,
  shape: SQUARE,
  ...extra,
});

describe("zapis mapy", () => {
  test("AC-MAP-001 / REQ-MAP-002…004: nowy domek z kształtem i atrybutami", async () => {
    const ev = await eventWithMap();
    const input = saveMapSchema.parse({ houses: [h("Domek 7", 6, { pricePerSlot: 30000, description: "Przy placu" })], pois: [] });
    const [saved] = await saveMapShapes(db, ev.id, input);
    expect(saved).toMatchObject({ name: "Domek 7", capacity: 6, pricePerSlot: 30000, active: true });
    expect(saved.shape).toEqual(SQUARE);
  });

  test("REQ-MAP-002: współrzędne spoza 0–1 i kształt < 3 punktów odrzucone", () => {
    expect(() => saveMapSchema.parse({ houses: [h("A", 1, { shape: [[0, 0], [1.2, 0], [1, 1]] })] })).toThrow();
    expect(() => saveMapSchema.parse({ houses: [h("A", 1, { shape: [[0, 0], [1, 0]] })] })).toThrow();
    expect(() => saveMapSchema.parse({ houses: [h("A", 0)] })).toThrow();
  });

  test("AC-MAP-002 / REQ-MAP-005: pojemność poniżej zajętych → „Zajęte 4 miejsca”", async () => {
    const ev = await eventWithMap();
    const house = await makeHouse(ev.id, { name: "Domek 1", capacity: 6 });
    for (let i = 0; i < 4; i++) await reserve(db, { eventId: ev.id, houseId: house.id, userId: (await makeUser()).id }, ctx);
    const err = await saveMapShapes(db, ev.id, { houses: [h("Domek 1", 3, { id: house.id })], pois: [] }).catch((e) => e);
    expect(err.code).toBe("CapacityBelowTaken");
    const { errorMessage } = await import("@/lib/errors");
    expect(errorMessage(err)).toContain("Zajęte 4 miejsca");
    expect((await db.house.findUniqueOrThrow({ where: { id: house.id } })).capacity).toBe(6);
    await saveMapShapes(db, ev.id, { houses: [h("Domek 1", 4, { id: house.id })], pois: [] });
  });

  test("REQ-MAP-010: minimalna liczba osób zapisywana; > slotów odrzucona", async () => {
    const ev = await eventWithMap();
    const [saved] = await saveMapShapes(db, ev.id, saveMapSchema.parse({ houses: [h("Domek 1", 6, { minOccupancy: 4 })], pois: [] }));
    expect(saved.minOccupancy).toBe(4);
    await expect(
      saveMapShapes(db, ev.id, { houses: [h("Domek 1", 3, { id: saved.id, minOccupancy: 4 })], pois: [] }),
    ).rejects.toMatchObject({ code: "MinAboveCapacity" });
    expect(() => saveMapSchema.parse({ houses: [h("A", 4, { minOccupancy: 0 })] })).toThrow();
    const [cleared] = await saveMapShapes(db, ev.id, saveMapSchema.parse({ houses: [h("Domek 1", 6, { id: saved.id, minOccupancy: null })] }));
    expect(cleared.minOccupancy).toBeNull();
  });

  test("REQ-MAP-006: nie można usunąć domku z aktywnymi rezerwacjami", async () => {
    const ev = await eventWithMap();
    const a = await makeHouse(ev.id, { name: "A" });
    const b = await makeHouse(ev.id, { name: "B" });
    await reserve(db, { eventId: ev.id, houseId: a.id, userId: (await makeUser()).id }, ctx);
    await expect(saveMapShapes(db, ev.id, { houses: [h("B", 4, { id: b.id })], pois: [] })).rejects.toMatchObject({
      code: "HouseHasReservations",
    });
    // usunięcie pustego domku działa
    await saveMapShapes(db, ev.id, { houses: [h("A", 4, { id: a.id })], pois: [] });
    expect(await db.house.count({ where: { eventId: ev.id } })).toBe(1);
  });

  test("REQ-MAP-004: nazwa unikalna w wydarzeniu; zamiana nazw dwóch domków działa", async () => {
    const ev = await eventWithMap();
    await expect(saveMapShapes(db, ev.id, { houses: [h("X", 1), h("x", 2)], pois: [] })).rejects.toMatchObject({
      code: "DuplicateName",
    });
    const a = await makeHouse(ev.id, { name: "A" });
    const b = await makeHouse(ev.id, { name: "B" });
    await saveMapShapes(db, ev.id, { houses: [h("B", 4, { id: a.id }), h("A", 4, { id: b.id })], pois: [] });
    expect((await db.house.findUniqueOrThrow({ where: { id: a.id } })).name).toBe("B");
  });

  test("REQ-MAP-008: POI zapisywane z mapą", async () => {
    const ev = await eventWithMap();
    await saveMapShapes(db, ev.id, { houses: [], pois: [{ label: "Parking", icon: "🅿️", shape: SQUARE }] });
    const map = await db.siteMap.findUniqueOrThrow({ where: { eventId: ev.id }, include: { pois: true } });
    expect(map.pois.map((p) => p.label)).toEqual(["Parking"]);
  });

  test("brak mapy → błąd NoMap", async () => {
    const ev = await makeEvent();
    await expect(saveMapShapes(db, ev.id, { houses: [], pois: [] })).rejects.toMatchObject({ code: "NoMap" });
  });
});

describe("stany domków", () => {
  test("REQ-MAP-020 / AC-MAP-003: kolory stanów", () => {
    expect(houseState({ taken: 0, capacity: 4, active: true })).toBe("free");
    expect(houseState({ taken: 2, capacity: 4, active: true })).toBe("partial");
    expect(houseState({ taken: 6, capacity: 6, active: true })).toBe("full");
    expect(houseState({ taken: 0, capacity: 6, active: false })).toBe("inactive");
  });

  test("REQ-MAP-027 / AC-MAP-007: stan „poniżej minimum”", () => {
    expect(houseState({ taken: 0, capacity: 6, minOccupancy: 4, active: true })).toBe("free");
    expect(houseState({ taken: 2, capacity: 6, minOccupancy: 4, active: true })).toBe("under");
    expect(houseState({ taken: 4, capacity: 6, minOccupancy: 4, active: true })).toBe("partial");
    expect(houseState({ taken: 2, capacity: 2, minOccupancy: 2, active: true })).toBe("full");
    expect(houseState({ taken: 2, capacity: 6, minOccupancy: null, active: true })).toBe("partial");
    expect(houseState({ taken: 2, capacity: 6, minOccupancy: 4, active: false })).toBe("inactive");
  });

  test("REQ-MAP-021: centroid etykiety", () => {
    const [x, y] = polygonCentroid(SQUARE);
    expect(x).toBeCloseTo(0.15);
    expect(y).toBeCloseTo(0.15);
  });

  test("REQ-MAP-020: `mine` tylko dla właściciela", async () => {
    const ev = await eventWithMap();
    const house = await makeHouse(ev.id);
    const u = await makeUser();
    await reserve(db, { eventId: ev.id, houseId: house.id, userId: u.id }, ctx);
    expect((await getOccupancy(db, ev.id, u.id))[house.id].mine).toBe(true);
    expect((await getOccupancy(db, ev.id, (await makeUser()).id))[house.id].mine).toBeUndefined();
  });
});
