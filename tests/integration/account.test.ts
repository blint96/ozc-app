import { beforeEach, describe, expect, test } from "vitest";
import { db } from "@/server/db";
import { resetDb, makeEvent, makeHouse, makeUser, TEST_PASSWORD } from "./helpers";
import { deleteAccount } from "@/domain/account";
import { reserve } from "@/domain/reservations";
import { createSession, validateSessionToken } from "@/server/auth/sessions";
import { authenticate } from "@/domain/users";

beforeEach(resetDb);
const DAY = 86_400_000;

describe("usunięcie konta", () => {
  test("REQ-AUTH-012: wymaga hasła; anuluje nadchodzące rezerwacje, anonimizuje głosy i dane", async () => {
    const u = await makeUser({ email: "rodo@example.com", nickname: "Rodo", firstName: "Jan", phone: "600100200" });
    const upcoming = await makeEvent();
    const past = await makeEvent({ startsAt: new Date(Date.now() - 30 * DAY), endsAt: new Date(Date.now() - 28 * DAY) });
    const h = await makeHouse(upcoming.id);
    const hp = await makeHouse(past.id);
    const r = await reserve(db, { eventId: upcoming.id, houseId: h.id, userId: u.id }, { actorId: u.id });
    const old = await db.reservation.create({ data: { eventId: past.id, houseId: hp.id, userId: u.id } });
    const cat = await db.votingCategory.create({ data: { eventId: upcoming.id, name: "Best" } });
    const car = await db.car.create({ data: { eventId: upcoming.id, name: "Supra" } });
    await db.vote.create({ data: { userId: u.id, categoryId: cat.id, carId: car.id } });
    const s = await createSession(db, u.id);

    await expect(deleteAccount(db, u.id, "zle-haslo", {})).rejects.toMatchObject({ code: "InvalidCredentials" });
    await deleteAccount(db, u.id, TEST_PASSWORD, { ip: "1.2.3.4" });

    expect((await db.reservation.findUniqueOrThrow({ where: { id: r.id } })).status).toBe("CANCELLED");
    expect((await db.reservation.findUniqueOrThrow({ where: { id: old.id } })).status).toBe("CONFIRMED"); // historia
    const vote = await db.vote.findFirstOrThrow();
    expect(vote.userId).toBeNull(); // głos zachowany, zanonimizowany
    const after = await db.user.findUniqueOrThrow({ where: { id: u.id } });
    expect(after.deletedAt).not.toBeNull();
    expect(after.email).not.toContain("rodo");
    expect(after.nickname).not.toBe("Rodo");
    expect([after.firstName, after.lastName, after.phone]).toEqual([null, null, null]);
    expect(await validateSessionToken(db, s.token)).toBeNull();
    await expect(authenticate(db, "rodo@example.com", TEST_PASSWORD, "9.9.9.9")).rejects.toMatchObject({ code: "InvalidCredentials" });
    // nick i e-mail są znów wolne
    await makeUser({ email: "rodo@example.com", nickname: "Rodo" });
  });

  test("REQ-AUTH-008: ostatni admin nie może usunąć konta", async () => {
    const a = await makeUser({ role: "ADMIN" });
    await expect(deleteAccount(db, a.id, TEST_PASSWORD, {})).rejects.toMatchObject({ code: "CannotRemoveOwnAdmin" });
  });
});
