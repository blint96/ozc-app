import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { db } from "@/server/db";
import { resetDb, makeEvent, makeHouse, makeUser } from "./helpers";
import { reserve, cancelReservation, moveReservation } from "@/domain/reservations";
import { processOutbox, MAX_ATTEMPTS, backoffMs } from "@/server/mailer";

const ctx = { actorId: null };
beforeEach(resetDb);
afterEach(() => {
  process.env.SMTP_HOST = "";
});

describe("e-maile (opcjonalne)", () => {
  test("AC-ADM-001 / REQ-ADM-001: bez SMTP rezerwacja działa i nic nie trafia do kolejki", async () => {
    process.env.SMTP_HOST = "";
    const ev = await makeEvent();
    const h = await makeHouse(ev.id);
    const u = await makeUser();
    const r = await reserve(db, { eventId: ev.id, houseId: h.id, userId: u.id }, ctx);
    expect(r.status).toBe("CONFIRMED");
    expect(await db.outboxEmail.count()).toBe(0);
  });

  test("REQ-ADM-002/003: potwierdzenie, anulowanie, przeniesienie przez admina — PL, z nazwą wydarzenia", async () => {
    process.env.SMTP_HOST = "smtp.invalid";
    const ev = await makeEvent({ name: "OZC 2026" });
    const [h1, h2] = [await makeHouse(ev.id, { name: "Domek 7" }), await makeHouse(ev.id, { name: "Domek 8" })];
    const u = await makeUser({ email: "bambo@example.com", nickname: "Bambo" });
    const r = await reserve(db, { eventId: ev.id, houseId: h1.id, userId: u.id }, ctx);
    await moveReservation(db, { reservationId: r.id, newHouseId: h2.id, actorId: "admin", asAdmin: true }, ctx);
    await cancelReservation(db, { reservationId: r.id, actorId: "admin", asAdmin: true }, ctx);
    const mails = await db.outboxEmail.findMany({ orderBy: { createdAt: "asc" } });
    expect(mails.map((m) => m.subject)).toEqual([
      "OZC 2026: potwierdzenie rezerwacji — Domek 7",
      "OZC 2026: zmiana domku — Domek 8",
      "OZC 2026: rezerwacja anulowana — Domek 8",
    ]);
    expect(mails.every((m) => m.to === "bambo@example.com" && m.html.includes("OZC 2026") && m.text.length > 0)).toBe(true);
    expect(mails[0].text).toContain("Możesz ją anulować do");
  });

  test("AC-ADM-002 / REQ-ADM-004: SMTP niedostępny — rezerwacja zapisana, e-mail wysłany po przywróceniu, max 5 prób z backoffem", async () => {
    process.env.SMTP_HOST = "smtp.invalid";
    const ev = await makeEvent();
    const h = await makeHouse(ev.id);
    const u = await makeUser();
    const r = await reserve(db, { eventId: ev.id, houseId: h.id, userId: u.id }, ctx);
    expect(r.status).toBe("CONFIRMED");

    let now = new Date();
    const down = async () => {
      throw new Error("ECONNREFUSED");
    };
    expect(await processOutbox(db, down, now)).toBe(0);
    let m = await db.outboxEmail.findFirstOrThrow();
    expect(m.attempts).toBe(1);
    expect(m.lastError).toContain("ECONNREFUSED");
    expect(m.nextAttemptAt.getTime()).toBe(now.getTime() + backoffMs(1));
    // przed upływem backoffu — nic się nie dzieje
    expect(await processOutbox(db, down, now)).toBe(0);
    expect((await db.outboxEmail.findFirstOrThrow()).attempts).toBe(1);

    // SMTP wraca
    const sent: string[] = [];
    now = new Date(m.nextAttemptAt.getTime() + 1);
    expect(await processOutbox(db, async (msg) => void sent.push(msg.subject), now)).toBe(1);
    m = await db.outboxEmail.findFirstOrThrow();
    expect(m.sentAt).not.toBeNull();
    expect(sent).toHaveLength(1);
    // drugi przebieg nie wysyła ponownie
    expect(await processOutbox(db, async (msg) => void sent.push(msg.subject), new Date(now.getTime() + 86_400_000))).toBe(0);

    // limit prób
    await db.outboxEmail.create({ data: { to: "x@example.com", subject: "s", html: "h", text: "t" } });
    let t = Date.now();
    for (let i = 0; i < MAX_ATTEMPTS + 2; i++) {
      t += 2 * 3600_000;
      await processOutbox(db, down, new Date(t));
    }
    expect((await db.outboxEmail.findFirstOrThrow({ where: { to: "x@example.com" } })).attempts).toBe(MAX_ATTEMPTS);
  });
});
