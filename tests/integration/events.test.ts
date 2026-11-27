import { beforeEach, describe, expect, test } from "vitest";
import { db } from "@/server/db";
import { resetDb, makeEvent, makeHouse, makeUser } from "./helpers";
import { createEvent, deleteEvent, duplicateEvent, updateEvent } from "@/domain/event-admin";

beforeEach(resetDb);

const data = (slug: string) => ({
  name: "OZC 2026",
  slug,
  startsAt: new Date("2026-06-12T10:00:00Z"),
  endsAt: new Date("2026-06-14T10:00:00Z"),
  status: "DRAFT" as const,
});

describe("wydarzenia", () => {
  test("REQ-EVT-001 / REQ-EVT-002: tworzenie i edycja wydarzenia", async () => {
    const e = await createEvent(db, data("ozc-2026"));
    const u = await updateEvent(db, e.id, { ...data("ozc-2026"), name: "OZC 2026 — edycja", status: "PUBLISHED" });
    expect(u.name).toBe("OZC 2026 — edycja");
    expect(u.status).toBe("PUBLISHED");
  });

  test("AC-EVT-005: zajęty slug → błąd walidacji", async () => {
    await createEvent(db, data("ozc-2026"));
    await expect(createEvent(db, data("ozc-2026"))).rejects.toMatchObject({ code: "SlugTaken" });
    const other = await createEvent(db, data("ozc-2027"));
    await expect(updateEvent(db, other.id, data("ozc-2026"))).rejects.toMatchObject({ code: "SlugTaken" });
  });

  test("REQ-EVT-001: usunąć można tylko DRAFT bez rezerwacji", async () => {
    const pub = await makeEvent({ status: "PUBLISHED" });
    await expect(deleteEvent(db, pub.id)).rejects.toMatchObject({ code: "EventNotDeletable" });
    const draft = await makeEvent({ status: "DRAFT" });
    const h = await makeHouse(draft.id);
    const u = await makeUser();
    await db.reservation.create({ data: { eventId: draft.id, houseId: h.id, userId: u.id } });
    await expect(deleteEvent(db, draft.id)).rejects.toMatchObject({ code: "EventNotDeletable" });
    const empty = await makeEvent({ status: "DRAFT" });
    await deleteEvent(db, empty.id);
    expect(await db.event.findUnique({ where: { id: empty.id } })).toBeNull();
  });

  test("AC-EVT-003 / REQ-EVT-007: duplikacja kopiuje mapę, 20 domków, 5 kategorii; bez rezerwacji i aut", async () => {
    const src = await makeEvent({ status: "PUBLISHED" });
    const map = await db.siteMap.create({ data: { eventId: src.id, imagePath: "x/map.webp", width: 100, height: 50 } });
    await db.mapPoi.create({ data: { mapId: map.id, label: "Parking", shape: [[0, 0], [1, 0], [1, 1]] } });
    const houses = [];
    for (let i = 0; i < 20; i++) houses.push(await makeHouse(src.id, { name: `Domek ${i + 1}`, capacity: 4, pricePerSlot: 30000 }));
    for (let i = 0; i < 5; i++) await db.votingCategory.create({ data: { eventId: src.id, name: `Kat ${i}` } });
    const u = await makeUser();
    await db.reservation.create({ data: { eventId: src.id, houseId: houses[0].id, userId: u.id } });
    await db.car.create({ data: { eventId: src.id, name: "Supra" } });

    const copy = await duplicateEvent(db, src.id, { name: "OZC 2027", slug: "ozc-2027" });
    expect(copy.status).toBe("DRAFT");
    const full = await db.event.findUniqueOrThrow({
      where: { id: copy.id },
      include: { map: { include: { pois: true } }, houses: true, categories: true, cars: true, reservations: true },
    });
    expect(full.map?.imagePath).toBe("x/map.webp");
    expect(full.map?.pois).toHaveLength(1);
    expect(full.houses).toHaveLength(20);
    expect(full.houses.every((h) => h.pricePerSlot === 30000 && h.capacity === 4)).toBe(true);
    expect(full.categories).toHaveLength(5);
    expect(full.cars).toHaveLength(0);
    expect(full.reservations).toHaveLength(0);
    await expect(duplicateEvent(db, src.id, { name: "X", slug: "ozc-2027" })).rejects.toMatchObject({ code: "SlugTaken" });
  });
});
