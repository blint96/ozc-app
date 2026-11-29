import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { db } from "@/server/db";
import { resetDb, makeEvent, makeUser } from "./helpers";
import {
  addCarPhoto,
  approveCar,
  assertCarOwner,
  createCar,
  deleteMyCar,
  publicCarWhere,
  revokeCarApproval,
  submitCar,
  updateMyCar,
} from "@/domain/cars";
import { castVote, getResults } from "@/domain/voting";

beforeEach(resetDb);
afterEach(() => {
  process.env.SMTP_HOST = "";
});

const ph = (n: number) => ({ fullPath: `e/full${n}.webp`, thumbPath: `e/thumb${n}.webp`, width: 1920, height: 1280 });
const ctx = { actorId: null };
const openEvent = () => makeEvent({ carSubmissionsEnabled: true, votingManualOpen: true });

describe("zgłoszenia aut przez uczestników (M8)", () => {
  test("AC-CAR-005 / REQ-CAR-008, REQ-CAR-009: zgłoszone auto oczekuje i nie jest publiczne", async () => {
    const ev = await openEvent();
    const u = await makeUser();
    const car = await submitCar(db, ev.id, u.id, { name: "Supra", year: 1997 }, ctx);
    for (let i = 0; i < 3; i++) await addCarPhoto(db, car.id, ph(i));
    expect(car.approval).toBe("PENDING");
    expect(car.submittedById).toBe(u.id);
    expect(car.ownerName).toBe(u.nickname);
    expect(await db.car.count({ where: { eventId: ev.id, ...publicCarWhere } })).toBe(0);
    const cat = await db.votingCategory.create({ data: { eventId: ev.id, name: "Best" } });
    await expect(castVote(db, { userId: u.id, categoryId: cat.id, carId: car.id })).rejects.toMatchObject({ code: "CarNotInEvent" });
    expect((await db.auditLog.findMany()).map((a) => a.action)).toEqual(["car.submit"]);
  });

  test("REQ-CAR-009: auta dodane przez admina są zaakceptowane od razu", async () => {
    const ev = await makeEvent();
    const car = await createCar(db, ev.id, { name: "E30", visible: true });
    expect(car.approval).toBe("APPROVED");
  });

  test("AC-CAR-006 / REQ-CAR-008: drugie zgłoszenie w tym samym wydarzeniu odrzucone (także równolegle)", async () => {
    const ev = await openEvent();
    const u = await makeUser();
    const results = await Promise.allSettled([
      submitCar(db, ev.id, u.id, { name: "A" }, ctx),
      submitCar(db, ev.id, u.id, { name: "B" }, ctx),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    await expect(submitCar(db, ev.id, u.id, { name: "C" }, ctx)).rejects.toMatchObject({ code: "AlreadySubmitted" });
    expect(await db.car.count({ where: { eventId: ev.id } })).toBe(1);
    // inne wydarzenie — można
    const ev2 = await openEvent();
    await expect(submitCar(db, ev2.id, u.id, { name: "D" }, ctx)).resolves.toBeTruthy();
  });

  test("AC-CAR-007 / REQ-CAR-013: zgłoszenia wyłączone, szkic lub archiwum → odrzucone", async () => {
    const u = await makeUser();
    const off = await makeEvent();
    await expect(submitCar(db, off.id, u.id, { name: "X" }, ctx)).rejects.toMatchObject({ code: "SubmissionsClosed" });
    const draft = await makeEvent({ status: "DRAFT", carSubmissionsEnabled: true });
    await expect(submitCar(db, draft.id, u.id, { name: "X" }, ctx)).rejects.toMatchObject({ code: "SubmissionsClosed" });
    const arch = await makeEvent({ status: "ARCHIVED", carSubmissionsEnabled: true });
    await expect(submitCar(db, arch.id, u.id, { name: "X" }, ctx)).rejects.toMatchObject({ code: "EventArchived" });
  });

  test("REQ-CAR-013: po wyłączeniu zgłoszeń właściciel nadal edytuje auto", async () => {
    const ev = await openEvent();
    const u = await makeUser();
    const car = await submitCar(db, ev.id, u.id, { name: "A" }, ctx);
    await db.event.update({ where: { id: ev.id }, data: { carSubmissionsEnabled: false } });
    await updateMyCar(db, car.id, u.id, { name: "A2", year: 2001 });
    expect((await db.car.findUniqueOrThrow({ where: { id: car.id } })).name).toBe("A2");
  });

  test("AC-CAR-008 / REQ-CAR-011: po akceptacji auto jest publiczne i można na nie głosować", async () => {
    const ev = await openEvent();
    const u = await makeUser();
    const admin = await makeUser({ role: "ADMIN" });
    const car = await submitCar(db, ev.id, u.id, { name: "A" }, ctx);
    const approved = await approveCar(db, car.id, { actorId: admin.id });
    expect(approved.approval).toBe("APPROVED");
    expect(approved.approvedById).toBe(admin.id);
    expect(approved.approvedAt).toBeInstanceOf(Date);
    expect(await db.car.count({ where: { eventId: ev.id, ...publicCarWhere } })).toBe(1);
    const cat = await db.votingCategory.create({ data: { eventId: ev.id, name: "Best" } });
    await castVote(db, { userId: u.id, categoryId: cat.id, carId: car.id });
    expect(await db.vote.count()).toBe(1);
  });

  test("AC-CAR-009 / REQ-CAR-010: edycja i podmiana zdjęć nie zmienia akceptacji", async () => {
    const ev = await openEvent();
    const u = await makeUser();
    const car = await submitCar(db, ev.id, u.id, { name: "Stara nazwa" }, ctx);
    await approveCar(db, car.id, ctx);
    await updateMyCar(db, car.id, u.id, { name: "Nowa nazwa", description: "opis" });
    await addCarPhoto(db, car.id, ph(1));
    const after = await db.car.findUniqueOrThrow({ where: { id: car.id } });
    expect(after.name).toBe("Nowa nazwa");
    expect(after.approval).toBe("APPROVED");
  });

  test("AC-CAR-010 / REQ-CAR-012: cofnięcie akceptacji ukrywa auto, ale nie kasuje głosów; ponowna akceptacja je przywraca", async () => {
    const ev = await openEvent();
    const owner = await makeUser();
    const car = await submitCar(db, ev.id, owner.id, { name: "Auto" }, ctx);
    await approveCar(db, car.id, ctx);
    const cat = await db.votingCategory.create({ data: { eventId: ev.id, name: "Best" } });
    for (let i = 0; i < 5; i++) {
      await castVote(db, { userId: (await makeUser()).id, categoryId: cat.id, carId: car.id });
    }
    const revoked = await revokeCarApproval(db, car.id, "Zdjęcia nie przedstawiają auta", ctx);
    expect(revoked.approval).toBe("REVOKED");
    expect(revoked.revokeReason).toBe("Zdjęcia nie przedstawiają auta");
    expect(await db.car.count({ where: { eventId: ev.id, ...publicCarWhere } })).toBe(0);
    await expect(castVote(db, { userId: owner.id, categoryId: cat.id, carId: car.id })).rejects.toMatchObject({ code: "CarNotInEvent" });
    expect(await db.vote.count({ where: { carId: car.id } })).toBe(5);
    const pub = await getResults(db, ev.id, { visibleOnly: true });
    expect(pub.categories[0].ranking).toHaveLength(0);

    const again = await approveCar(db, car.id, ctx);
    expect(again.revokeReason).toBeNull();
    const pub2 = await getResults(db, ev.id, { visibleOnly: true });
    expect(pub2.categories[0].ranking[0]).toMatchObject({ carId: car.id, votes: 5 });
    expect((await db.auditLog.findMany({ orderBy: { createdAt: "asc" } })).map((a) => a.action)).toEqual([
      "car.submit",
      "car.approve",
      "car.revoke",
      "car.approve",
    ]);
  });

  test("AC-CAR-011 / REQ-CAR-010: inny uczestnik nie może edytować ani usuwać cudzego auta", async () => {
    const ev = await openEvent();
    const a = await makeUser();
    const b = await makeUser();
    const car = await submitCar(db, ev.id, a.id, { name: "A" }, ctx);
    await expect(updateMyCar(db, car.id, b.id, { name: "hack" })).rejects.toMatchObject({ code: "Forbidden" });
    await expect(assertCarOwner(db, car.id, b.id)).rejects.toMatchObject({ code: "Forbidden" });
    await expect(deleteMyCar(db, car.id, b.id, ctx)).rejects.toMatchObject({ code: "Forbidden" });
    // auto admina też nie należy do uczestnika
    const adminCar = await createCar(db, ev.id, { name: "Admina", visible: true, ownerUserId: a.id });
    await expect(assertCarOwner(db, adminCar.id, a.id)).rejects.toMatchObject({ code: "Forbidden" });
  });

  test("REQ-CAR-010: właściciel usuwa auto tylko bez głosów", async () => {
    const ev = await openEvent();
    const u = await makeUser();
    const car = await submitCar(db, ev.id, u.id, { name: "A" }, ctx);
    await approveCar(db, car.id, ctx);
    const cat = await db.votingCategory.create({ data: { eventId: ev.id, name: "Best" } });
    const vote = await db.vote.create({ data: { userId: (await makeUser()).id, categoryId: cat.id, carId: car.id } });
    await expect(deleteMyCar(db, car.id, u.id, ctx)).rejects.toMatchObject({ code: "CarHasVotes" });
    await db.vote.delete({ where: { id: vote.id } });
    await deleteMyCar(db, car.id, u.id, ctx);
    expect(await db.car.count()).toBe(0);
  });

  test("REQ-EVT-006: archiwum — właściciel nie edytuje, admin nie akceptuje", async () => {
    const ev = await openEvent();
    const u = await makeUser();
    const car = await submitCar(db, ev.id, u.id, { name: "A" }, ctx);
    await db.event.update({ where: { id: ev.id }, data: { status: "ARCHIVED" } });
    await expect(updateMyCar(db, car.id, u.id, { name: "B" })).rejects.toMatchObject({ code: "EventArchived" });
    await expect(approveCar(db, car.id, ctx)).rejects.toMatchObject({ code: "EventArchived" });
  });

  test("REQ-CAR-014: e-mail do właściciela o akceptacji i cofnięciu (gdy SMTP)", async () => {
    process.env.SMTP_HOST = "smtp.invalid";
    const ev = await openEvent();
    const u = await makeUser();
    const car = await submitCar(db, ev.id, u.id, { name: "Supra" }, ctx);
    await approveCar(db, car.id, ctx);
    await revokeCarApproval(db, car.id, "Brak zdjęć", ctx);
    const mails = await db.outboxEmail.findMany({ orderBy: { createdAt: "asc" } });
    expect(mails.map((m) => m.to)).toEqual([u.email, u.email]);
    expect(mails[0].subject).toContain("zaakceptowane");
    expect(mails[1].subject).toContain("cofnięto");
    expect(mails[1].text).toContain("Brak zdjęć");
    // auto admina — brak e-maila
    const adminCar = await createCar(db, ev.id, { name: "E30", visible: true });
    await revokeCarApproval(db, adminCar.id, null, ctx);
    expect(await db.outboxEmail.count()).toBe(2);
  });
});
