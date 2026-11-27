import { beforeEach, describe, expect, test } from "vitest";
import { db } from "@/server/db";
import { resetDb, makeEvent, makeUser } from "./helpers";
import { castVote, deleteCategory, getMyVotes, getResults, podium, setVotingOpen } from "@/domain/voting";

beforeEach(resetDb);

async function setup(opts: { open?: boolean } = {}) {
  const ev = await makeEvent({ votingManualOpen: opts.open ?? true });
  const cats = [];
  for (const n of ["Best in Show", "JDM", "Klasyk"]) cats.push(await db.votingCategory.create({ data: { eventId: ev.id, name: n } }));
  const cars = [];
  for (const n of ["A", "B", "C", "D"]) cars.push(await db.car.create({ data: { eventId: ev.id, name: n } }));
  return { ev, cats, cars };
}

describe("głosowanie", () => {
  test("AC-VOTE-001: głosy w 2 z 3 kategorii", async () => {
    const { ev, cats, cars } = await setup();
    const u = await makeUser();
    await castVote(db, { userId: u.id, categoryId: cats[0].id, carId: cars[0].id });
    await castVote(db, { userId: u.id, categoryId: cats[1].id, carId: cars[1].id });
    const mine = await getMyVotes(db, ev.id, u.id);
    expect(Object.keys(mine)).toHaveLength(2);
    expect(mine[cats[2].id]).toBeUndefined();
  });

  test("AC-VOTE-002 / REQ-VOTE-004: ponowny głos w kategorii = zmiana", async () => {
    const { cats, cars } = await setup();
    const u = await makeUser();
    expect((await castVote(db, { userId: u.id, categoryId: cats[1].id, carId: cars[0].id })).changed).toBe(false);
    expect((await castVote(db, { userId: u.id, categoryId: cats[1].id, carId: cars[1].id })).changed).toBe(true);
    const votes = await db.vote.findMany({ where: { userId: u.id, categoryId: cats[1].id } });
    expect(votes).toHaveLength(1);
    expect(votes[0].carId).toBe(cars[1].id);
  });

  test("AC-VOTE-003: to samo auto w dwóch kategoriach — oba głosy ważne", async () => {
    const { cats, cars } = await setup();
    const u = await makeUser();
    await castVote(db, { userId: u.id, categoryId: cats[1].id, carId: cars[0].id });
    await castVote(db, { userId: u.id, categoryId: cats[0].id, carId: cars[0].id });
    expect(await db.vote.count({ where: { userId: u.id, carId: cars[0].id } })).toBe(2);
  });

  test("AC-VOTE-004: uczestnik bez rezerwacji może głosować", async () => {
    const { cats, cars } = await setup();
    const u = await makeUser();
    expect(await db.reservation.count({ where: { userId: u.id } })).toBe(0);
    await castVote(db, { userId: u.id, categoryId: cats[0].id, carId: cars[0].id });
    expect(await db.vote.count({ where: { userId: u.id } })).toBe(1);
  });

  test("AC-VOTE-005 / REQ-VOTE-002: zamknięte głosowanie odrzuca głos; okno czasowe działa", async () => {
    const { ev, cats, cars } = await setup({ open: false });
    const u = await makeUser();
    await expect(castVote(db, { userId: u.id, categoryId: cats[0].id, carId: cars[0].id })).rejects.toMatchObject({ code: "VotingClosed" });
    await db.event.update({ where: { id: ev.id }, data: { votingOpensAt: new Date(Date.now() - 1000), votingClosesAt: new Date(Date.now() + 3600_000) } });
    await castVote(db, { userId: u.id, categoryId: cats[0].id, carId: cars[0].id });
    // ręczne zamknięcie w trakcie okna
    await setVotingOpen(db, ev.id, false, { actorId: null });
    await expect(castVote(db, { userId: u.id, categoryId: cats[1].id, carId: cars[0].id })).rejects.toMatchObject({ code: "VotingClosed" });
    // DRAFT / ARCHIVED — zamknięte mimo przełącznika
    await db.event.update({ where: { id: ev.id }, data: { votingManualOpen: true, status: "ARCHIVED" } });
    await expect(castVote(db, { userId: u.id, categoryId: cats[1].id, carId: cars[0].id })).rejects.toMatchObject({ code: "VotingClosed" });
  });

  test("AC-VOTE-007: 2 równoległe żądania tego samego uczestnika → dokładnie 1 głos", async () => {
    const { cats, cars } = await setup();
    const u = await makeUser();
    await Promise.all([
      castVote(db, { userId: u.id, categoryId: cats[0].id, carId: cars[0].id }),
      castVote(db, { userId: u.id, categoryId: cats[0].id, carId: cars[1].id }),
      castVote(db, { userId: u.id, categoryId: cats[0].id, carId: cars[2].id }),
    ]);
    expect(await db.vote.count({ where: { userId: u.id, categoryId: cats[0].id } })).toBe(1);
  });

  test("AC-VOTE-008 / REQ-VOTE-005: auto z innego wydarzenia i auto ukryte odrzucone", async () => {
    const { cats } = await setup();
    const other = await makeEvent();
    const foreign = await db.car.create({ data: { eventId: other.id, name: "Obce" } });
    const hidden = await db.car.create({ data: { eventId: cats[0].eventId, name: "Ukryte", visible: false } });
    const u = await makeUser();
    await expect(castVote(db, { userId: u.id, categoryId: cats[0].id, carId: foreign.id })).rejects.toMatchObject({ code: "CarNotInEvent" });
    await expect(castVote(db, { userId: u.id, categoryId: cats[0].id, carId: hidden.id })).rejects.toMatchObject({ code: "CarNotInEvent" });
  });

  test("REQ-VOTE-006/008: wyniki, liczba głosujących, remisy; podium top 3", async () => {
    const { ev, cats, cars } = await setup();
    const us = await Promise.all([1, 2, 3, 4, 5].map(() => makeUser()));
    // Best: A=2, B=2, C=1 → remis na 1. miejscu
    await castVote(db, { userId: us[0].id, categoryId: cats[0].id, carId: cars[0].id });
    await castVote(db, { userId: us[1].id, categoryId: cats[0].id, carId: cars[0].id });
    await castVote(db, { userId: us[2].id, categoryId: cats[0].id, carId: cars[1].id });
    await castVote(db, { userId: us[3].id, categoryId: cats[0].id, carId: cars[1].id });
    await castVote(db, { userId: us[4].id, categoryId: cats[0].id, carId: cars[2].id });
    await castVote(db, { userId: us[0].id, categoryId: cats[1].id, carId: cars[3].id });
    const r = await getResults(db, ev.id);
    expect(r.voters).toBe(5);
    const best = r.categories.find((c) => c.name === "Best in Show")!;
    expect(best.totalVotes).toBe(5);
    expect(best.ranking.map((x) => [x.name, x.votes, x.rank, x.tied])).toEqual([
      ["A", 2, 1, true],
      ["B", 2, 1, true],
      ["C", 1, 3, false],
    ]);
    expect(podium(best.ranking)).toHaveLength(3);
  });

  test("REQ-VOTE-001: usunięcie kategorii z głosami wymaga potwierdzenia", async () => {
    const { cats, cars } = await setup();
    const u = await makeUser();
    await castVote(db, { userId: u.id, categoryId: cats[0].id, carId: cars[0].id });
    await expect(deleteCategory(db, cats[0].id, false, { actorId: null })).rejects.toMatchObject({ code: "CategoryHasVotes" });
    await deleteCategory(db, cats[0].id, true, { actorId: null });
    expect(await db.vote.count()).toBe(0);
  });
});
