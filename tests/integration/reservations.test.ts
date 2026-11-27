import { beforeEach, describe, expect, test } from "vitest";
import { db } from "@/server/db";
import { resetDb, makeEvent, makeHouse, makeUser } from "./helpers";
import {
  cancelReservation,
  createManualReservation,
  moveReservation,
  reserve,
  setAdminNote,
  setPayment,
} from "@/domain/reservations";
import { getOccupancy } from "@/domain/map";

const ctx = { actorId: null, ip: "127.0.0.1" };
const DAY = 86_400_000;

beforeEach(resetDb);

describe("rezerwacja", () => {
  test("AC-RES-001 / REQ-RES-001: rezerwacja CONFIRMED zmniejsza liczbę wolnych slotów", async () => {
    const ev = await makeEvent();
    const h = await makeHouse(ev.id, { capacity: 2 });
    const u = await makeUser();
    const r = await reserve(db, { eventId: ev.id, houseId: h.id, userId: u.id, notes: "Przyjadę w piątek w nocy" }, ctx);
    expect(r.status).toBe("CONFIRMED");
    expect(r.notes).toBe("Przyjadę w piątek w nocy");
    const occ = await getOccupancy(db, ev.id, null);
    expect(occ[h.id].capacity - occ[h.id].taken).toBe(1);
  });

  test("REQ-RES-002 / AC-EVT-002: poza oknem zapisów — odmowa", async () => {
    const ev = await makeEvent({ reservationOpensAt: new Date(Date.now() + DAY) });
    const h = await makeHouse(ev.id);
    const u = await makeUser();
    await expect(reserve(db, { eventId: ev.id, houseId: h.id, userId: u.id }, ctx)).rejects.toMatchObject({ code: "WindowClosed" });
  });

  test("REQ-RES-002: DRAFT i nieaktywny domek — odmowa", async () => {
    const draft = await makeEvent({ status: "DRAFT" });
    const h1 = await makeHouse(draft.id);
    const u = await makeUser();
    await expect(reserve(db, { eventId: draft.id, houseId: h1.id, userId: u.id }, ctx)).rejects.toMatchObject({ code: "WindowClosed" });
    const ev = await makeEvent();
    const h2 = await makeHouse(ev.id, { active: false });
    await expect(reserve(db, { eventId: ev.id, houseId: h2.id, userId: u.id }, ctx)).rejects.toMatchObject({ code: "HouseInactive" });
  });

  test("AC-EVT-004: ARCHIVED — rezerwacja odrzucona", async () => {
    const ev = await makeEvent({ status: "ARCHIVED" });
    const h = await makeHouse(ev.id);
    const u = await makeUser();
    await expect(reserve(db, { eventId: ev.id, houseId: h.id, userId: u.id }, ctx)).rejects.toMatchObject({ code: "EventArchived" });
  });

  test("REQ-RES-003: max jedna aktywna rezerwacja na wydarzenie (także w bazie)", async () => {
    const ev = await makeEvent();
    const h1 = await makeHouse(ev.id);
    const h2 = await makeHouse(ev.id);
    const u = await makeUser();
    await reserve(db, { eventId: ev.id, houseId: h1.id, userId: u.id }, ctx);
    await expect(reserve(db, { eventId: ev.id, houseId: h2.id, userId: u.id }, ctx)).rejects.toMatchObject({ code: "AlreadyReserved" });
    // indeks częściowy w bazie
    await expect(db.reservation.create({ data: { eventId: ev.id, houseId: h2.id, userId: u.id } })).rejects.toThrow();
    // ten sam użytkownik może rezerwować w innym wydarzeniu
    const ev2 = await makeEvent();
    const h3 = await makeHouse(ev2.id);
    await reserve(db, { eventId: ev2.id, houseId: h3.id, userId: u.id }, ctx);
  });

  test("REQ-RES-003: równoległe rezerwacje tego samego uczestnika w dwóch domkach → dokładnie 1", async () => {
    const ev = await makeEvent();
    const hs = await Promise.all([makeHouse(ev.id), makeHouse(ev.id), makeHouse(ev.id)]);
    const u = await makeUser();
    const res = await Promise.allSettled(hs.map((h) => reserve(db, { eventId: ev.id, houseId: h.id, userId: u.id }, ctx)));
    expect(res.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.reservation.count({ where: { userId: u.id, status: "CONFIRMED" } })).toBe(1);
  });

  test("AC-RES-002 / REQ-RES-004: dwóch uczestników jednocześnie na ostatni slot → dokładnie jeden sukces", async () => {
    const ev = await makeEvent();
    const h = await makeHouse(ev.id, { capacity: 3 });
    for (let i = 0; i < 2; i++) await reserve(db, { eventId: ev.id, houseId: h.id, userId: (await makeUser()).id }, ctx);
    const [a, b] = [await makeUser(), await makeUser()];
    const res = await Promise.allSettled([
      reserve(db, { eventId: ev.id, houseId: h.id, userId: a.id }, ctx),
      reserve(db, { eventId: ev.id, houseId: h.id, userId: b.id }, ctx),
    ]);
    const ok = res.filter((r) => r.status === "fulfilled");
    const failed = res.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(ok).toHaveLength(1);
    expect(failed).toHaveLength(1);
    expect(failed[0].reason.code).toBe("HouseFull");
    expect(await db.reservation.count({ where: { houseId: h.id, status: "CONFIRMED" } })).toBe(3);
  });

  test("AC-RES-003 / REQ-RES-004: 200 równoległych prób na 20 domkach — brak overbookingu", async () => {
    const ev = await makeEvent();
    const houses: Awaited<ReturnType<typeof makeHouse>>[] = [];
    for (let i = 0; i < 20; i++) houses.push(await makeHouse(ev.id, { capacity: 1 + (i % 6) }));
    const users = [];
    for (let i = 0; i < 200; i++) users.push(await makeUser());
    const results = await Promise.allSettled(
      users.map((u, i) => reserve(db, { eventId: ev.id, houseId: houses[i % 20].id, userId: u.id }, ctx)),
    );
    const unexpected = results.filter(
      (r): r is PromiseRejectedResult => r.status === "rejected" && r.reason?.code !== "HouseFull",
    );
    expect(unexpected.map((r) => String(r.reason))).toEqual([]);
    for (const h of houses) {
      const n = await db.reservation.count({ where: { houseId: h.id, status: "CONFIRMED" } });
      expect(n).toBeLessThanOrEqual(h.capacity);
      expect(n).toBe(h.capacity); // 10 prób na domek, pojemność ≤ 6 → domek pełny
    }
    const total = houses.reduce((s, h) => s + h.capacity, 0);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(total);
  }, 120_000);
});

describe("anulowanie i zmiana domku", () => {
  test("REQ-RES-005 / AC-RES-008: anulowanie zwalnia slot", async () => {
    const ev = await makeEvent();
    const h = await makeHouse(ev.id, { capacity: 1 });
    const u = await makeUser();
    const r = await reserve(db, { eventId: ev.id, houseId: h.id, userId: u.id }, ctx);
    expect((await getOccupancy(db, ev.id, null))[h.id].taken).toBe(1);
    await cancelReservation(db, { reservationId: r.id, actorId: u.id, asAdmin: false }, ctx);
    expect((await getOccupancy(db, ev.id, null))[h.id].taken).toBe(0);
    // po anulowaniu można zarezerwować ponownie
    await reserve(db, { eventId: ev.id, houseId: h.id, userId: u.id }, ctx);
  });

  test("AC-RES-005: po terminie anulowania uczestnik nie może, admin może", async () => {
    const ev = await makeEvent({ cancellationDeadline: new Date(Date.now() + DAY) });
    const h = await makeHouse(ev.id);
    const u = await makeUser();
    const r = await reserve(db, { eventId: ev.id, houseId: h.id, userId: u.id }, ctx);
    const later = new Date(Date.now() + 2 * DAY);
    await expect(
      cancelReservation(db, { reservationId: r.id, actorId: u.id, asAdmin: false }, ctx, later),
    ).rejects.toMatchObject({ code: "DeadlinePassed" });
    const admin = await makeUser({ role: "ADMIN" });
    await cancelReservation(db, { reservationId: r.id, actorId: admin.id, asAdmin: true }, ctx, later);
    expect((await db.reservation.findUniqueOrThrow({ where: { id: r.id } })).status).toBe("CANCELLED");
  });

  test("REQ-RES-005: nie można anulować cudzej rezerwacji", async () => {
    const ev = await makeEvent();
    const h = await makeHouse(ev.id);
    const [u, other] = [await makeUser(), await makeUser()];
    const r = await reserve(db, { eventId: ev.id, houseId: h.id, userId: u.id }, ctx);
    await expect(cancelReservation(db, { reservationId: r.id, actorId: other.id, asAdmin: false }, ctx)).rejects.toMatchObject({
      code: "NotOwner",
    });
  });

  test("REQ-RES-006: zmiana domku atomowo", async () => {
    const ev = await makeEvent();
    const [h1, h2] = [await makeHouse(ev.id), await makeHouse(ev.id)];
    const u = await makeUser();
    const r = await reserve(db, { eventId: ev.id, houseId: h1.id, userId: u.id }, ctx);
    const moved = await moveReservation(db, { reservationId: r.id, newHouseId: h2.id, actorId: u.id, asAdmin: false }, ctx);
    expect(moved.id).toBe(r.id);
    expect(moved.houseId).toBe(h2.id);
    const occ = await getOccupancy(db, ev.id, u.id);
    expect(occ[h1.id].taken).toBe(0);
    expect(occ[h2.id]).toMatchObject({ taken: 1, mine: true });
  });

  test("AC-RES-006: zmiana na pełny domek — stara rezerwacja nienaruszona", async () => {
    const ev = await makeEvent();
    const [h1, full] = [await makeHouse(ev.id), await makeHouse(ev.id, { capacity: 1 })];
    await reserve(db, { eventId: ev.id, houseId: full.id, userId: (await makeUser()).id }, ctx);
    const u = await makeUser();
    const r = await reserve(db, { eventId: ev.id, houseId: h1.id, userId: u.id }, ctx);
    await expect(
      moveReservation(db, { reservationId: r.id, newHouseId: full.id, actorId: u.id, asAdmin: false }, ctx),
    ).rejects.toMatchObject({ code: "HouseFull" });
    const after = await db.reservation.findUniqueOrThrow({ where: { id: r.id } });
    expect(after).toMatchObject({ houseId: h1.id, status: "CONFIRMED" });
  });

  test("REQ-RES-004: równoległe przenosiny dwóch osób na ostatni slot", async () => {
    const ev = await makeEvent();
    const target = await makeHouse(ev.id, { capacity: 1 });
    const [ha, hb] = [await makeHouse(ev.id), await makeHouse(ev.id)];
    const [a, b] = [await makeUser(), await makeUser()];
    const ra = await reserve(db, { eventId: ev.id, houseId: ha.id, userId: a.id }, ctx);
    const rb = await reserve(db, { eventId: ev.id, houseId: hb.id, userId: b.id }, ctx);
    const res = await Promise.allSettled([
      moveReservation(db, { reservationId: ra.id, newHouseId: target.id, actorId: a.id, asAdmin: false }, ctx),
      moveReservation(db, { reservationId: rb.id, newHouseId: target.id, actorId: b.id, asAdmin: false }, ctx),
    ]);
    expect(res.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db.reservation.count({ where: { houseId: target.id, status: "CONFIRMED" } })).toBe(1);
  });
});

describe("admin", () => {
  test("REQ-RES-008: przeniesienie przez admina z kontrolą slotów, płatność z datą, notatka", async () => {
    const ev = await makeEvent();
    const [h1, h2] = [await makeHouse(ev.id), await makeHouse(ev.id, { capacity: 1 })];
    const u = await makeUser();
    const admin = await makeUser({ role: "ADMIN" });
    const r = await reserve(db, { eventId: ev.id, houseId: h1.id, userId: u.id }, ctx);
    await moveReservation(db, { reservationId: r.id, newHouseId: h2.id, actorId: admin.id, asAdmin: true }, ctx);
    const paid = await setPayment(db, { reservationId: r.id, paid: true }, ctx);
    expect(paid.paymentStatus).toBe("PAID");
    expect(paid.paidAt).not.toBeNull();
    const unpaid = await setPayment(db, { reservationId: r.id, paid: false }, ctx);
    expect(unpaid.paidAt).toBeNull();
    const noted = await setAdminNote(db, { reservationId: r.id, note: "Wpłata gotówką" }, ctx);
    expect(noted.adminNote).toBe("Wpłata gotówką");
    // admin przenosi poza oknem zapisów
    const closed = await db.event.update({ where: { id: ev.id }, data: { reservationClosesAt: new Date(Date.now() - 1000) } });
    expect(closed).toBeTruthy();
    await moveReservation(db, { reservationId: r.id, newHouseId: h1.id, actorId: admin.id, asAdmin: true }, ctx);
  });

  test("REQ-RES-010: ręczna rezerwacja admina — poza oknem, widoczny podpis, kontrola slotów", async () => {
    const ev = await makeEvent({ reservationOpensAt: new Date(Date.now() + 10 * DAY) });
    const h = await makeHouse(ev.id, { capacity: 1 });
    const r = await createManualReservation(db, { eventId: ev.id, houseId: h.id, contactName: "Wujek Staszek", contactInfo: "600 000 000" }, ctx);
    expect(r.userId).toBeNull();
    const occ = await getOccupancy(db, ev.id, "viewer");
    expect(occ[h.id].names).toEqual(["Wujek Staszek"]);
    await expect(
      createManualReservation(db, { eventId: ev.id, houseId: h.id, contactName: "Ciocia" }, ctx),
    ).rejects.toMatchObject({ code: "HouseFull" });
  });

  test("REQ-RES-011: audit log z IP", async () => {
    const ev = await makeEvent();
    const h = await makeHouse(ev.id);
    const u = await makeUser();
    const r = await reserve(db, { eventId: ev.id, houseId: h.id, userId: u.id }, { actorId: u.id, ip: "10.1.2.3" });
    await cancelReservation(db, { reservationId: r.id, actorId: u.id, asAdmin: false }, { actorId: u.id, ip: "10.1.2.3" });
    const logs = await db.auditLog.findMany({ where: { entityId: r.id }, orderBy: { createdAt: "asc" } });
    expect(logs.map((l) => l.action)).toEqual(["reservation.create", "reservation.cancel"]);
    expect(logs.every((l) => l.ip === "10.1.2.3" && l.actorId === u.id)).toBe(true);
  });
});

describe("widoczność danych", () => {
  test("AC-MAP-006 / AC-MAP-005: zalogowany widzi nicki, gość nie; brak e-maili", async () => {
    const ev = await makeEvent();
    const h = await makeHouse(ev.id, { capacity: 4 });
    const bambo = await makeUser({ nickname: "Bambo", email: "bambo-x@example.com", lastName: "Kowalski" });
    const kizior = await makeUser({ nickname: "Kizior" });
    await reserve(db, { eventId: ev.id, houseId: h.id, userId: bambo.id }, ctx);
    await reserve(db, { eventId: ev.id, houseId: h.id, userId: kizior.id }, ctx);
    const viewer = await makeUser();
    const forUser = await getOccupancy(db, ev.id, viewer.id);
    expect(forUser[h.id].names).toEqual(["Bambo", "Kizior"]);
    expect(JSON.stringify(forUser)).not.toMatch(/example\.com|Kowalski/);
    const forGuest = await getOccupancy(db, ev.id, null);
    expect(forGuest[h.id].names).toBeUndefined();
    expect(forGuest[h.id].mine).toBeUndefined();
    expect(forGuest[h.id].taken).toBe(2);
  });
});
