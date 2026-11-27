import { beforeEach, describe, expect, test } from "vitest";
import { db } from "@/server/db";
import { resetDb, makeEvent, makeHouse, makeUser, SQUARE } from "./helpers";
import { authenticate } from "@/domain/users";
import { saveMapShapes } from "@/domain/map";
import { createCar, deleteCar } from "@/domain/cars";
import { getResults, setResultsPublished, deleteCategory } from "@/domain/voting";
import { setAdminNote } from "@/domain/reservations";

beforeEach(resetDb);

describe("utwardzenie", () => {
  test("REQ-AUTH-010: równoległe próby logowania nie omijają limitu 10 / konto", async () => {
    const u = await makeUser({ email: "par@example.com" });
    const res = await Promise.allSettled(
      Array.from({ length: 40 }, (_, i) => authenticate(db, "par@example.com", "zle-haslo", `10.9.${i}.1`)),
    );
    const codes = res.map((r) => (r.status === "rejected" ? r.reason.code : "OK"));
    expect(codes.filter((c) => c === "InvalidCredentials").length).toBeLessThanOrEqual(10);
    expect(codes.filter((c) => c === "RateLimited").length).toBeGreaterThanOrEqual(30);
    expect(u).toBeTruthy();
  });

  test("REQ-AUTH-010: udane logowania nie zużywają limitu IP (wspólne Wi-Fi na zlocie)", async () => {
    const users = await Promise.all(Array.from({ length: 35 }, () => makeUser()));
    for (const u of users) await authenticate(db, u.email, "Test-haslo-123!", "192.168.0.1");
  });

  test("REQ-EVT-006: ARCHIVED — admin też nie zmienia mapy, aut, kategorii, wyników, notatek", async () => {
    const ev = await makeEvent();
    await db.siteMap.create({ data: { eventId: ev.id, imagePath: "x.webp", width: 10, height: 10 } });
    const h = await makeHouse(ev.id);
    const car = await createCar(db, ev.id, { name: "A", visible: true });
    const cat = await db.votingCategory.create({ data: { eventId: ev.id, name: "K" } });
    const r = await db.reservation.create({ data: { eventId: ev.id, houseId: h.id, contactName: "X" } });
    await db.event.update({ where: { id: ev.id }, data: { status: "ARCHIVED" } });
    const ctx = { actorId: null };
    const checks = [
      saveMapShapes(db, ev.id, { houses: [{ id: h.id, name: "Nowa", capacity: 4, active: true, shape: SQUARE }], pois: [] }),
      createCar(db, ev.id, { name: "B", visible: true }),
      deleteCar(db, car.id, true, ctx),
      deleteCategory(db, cat.id, true, ctx),
      setResultsPublished(db, ev.id, true, ctx),
      setAdminNote(db, { reservationId: r.id, note: "x" }, ctx),
    ];
    for (const p of checks) await expect(p).rejects.toMatchObject({ code: "EventArchived" });
  });

  test("REQ-VOTE-007: ukryte auto nie trafia na publiczne podium", async () => {
    const ev = await makeEvent({ votingManualOpen: true });
    const cat = await db.votingCategory.create({ data: { eventId: ev.id, name: "Best" } });
    const hidden = await db.car.create({ data: { eventId: ev.id, name: "Ukryte" } });
    await db.vote.create({ data: { userId: (await makeUser()).id, categoryId: cat.id, carId: hidden.id } });
    await db.car.update({ where: { id: hidden.id }, data: { visible: false } });
    expect((await getResults(db, ev.id)).categories[0].ranking).toHaveLength(1); // admin widzi
    expect((await getResults(db, ev.id, { visibleOnly: true })).categories[0].ranking).toHaveLength(0);
  });
});
