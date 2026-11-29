import type { PrismaClient } from "@prisma/client";
import type { Db } from "@/server/db";
import { DomainError } from "./errors";
import { assertEventWritable } from "./guards";
import { isVotingOpen } from "./events";
import { audit, type AuditContext } from "@/server/audit";
import { isCarPublic, publicCarWhere } from "./cars";

/**
 * REQ-VOTE-002, REQ-VOTE-004, REQ-VOTE-005: głos = upsert (uczestnik, kategoria).
 * Walidacja: głosowanie otwarte, auto i kategoria z tego samego wydarzenia, auto widoczne.
 * AC-VOTE-007: atomowy INSERT … ON CONFLICT — równoległe żądania dają dokładnie 1 głos.
 */
export async function castVote(
  db: Db,
  input: { userId: string; categoryId: string; carId: string },
  now = new Date(),
): Promise<{ changed: boolean }> {
  const category = await db.votingCategory.findUnique({ where: { id: input.categoryId }, include: { event: true } });
  if (!category) throw new DomainError("NotFound");
  if (!isVotingOpen(category.event, now)) throw new DomainError("VotingClosed");
  const car = await db.car.findUnique({ where: { id: input.carId }, select: { eventId: true, visible: true, approval: true } });
  // REQ-CAR-009, REQ-CAR-012: tylko auta publiczne (widoczne i zaakceptowane)
  if (!car || car.eventId !== category.eventId || !isCarPublic(car)) throw new DomainError("CarNotInEvent");
  const user = await db.user.findUnique({ where: { id: input.userId }, select: { deletedAt: true } });
  if (!user || user.deletedAt) throw new DomainError("Unauthorized");
  const rows = await db.$queryRaw<{ inserted: boolean }[]>`
    INSERT INTO "Vote" ("id", "userId", "categoryId", "carId", "createdAt", "updatedAt")
    VALUES (${"v" + crypto.randomUUID().replace(/-/g, "").slice(0, 24)}, ${input.userId}, ${input.categoryId}, ${input.carId}, ${now}, ${now})
    ON CONFLICT ("userId", "categoryId") DO UPDATE SET "carId" = EXCLUDED."carId", "updatedAt" = EXCLUDED."updatedAt"
    RETURNING (xmax = 0) AS inserted`;
  return { changed: !rows[0]?.inserted };
}

/** Głosy uczestnika w wydarzeniu: categoryId → carId. */
export async function getMyVotes(db: Db, eventId: string, userId: string): Promise<Record<string, string>> {
  const votes = await db.vote.findMany({ where: { userId, category: { eventId } }, select: { categoryId: true, carId: true } });
  return Object.fromEntries(votes.map((v) => [v.categoryId, v.carId]));
}

export interface RankedCar {
  carId: string;
  name: string;
  startNumber: number | null;
  votes: number;
  rank: number; // ranking „1224” — remisy dzielą miejsce
  tied: boolean;
}

export interface CategoryResult {
  categoryId: string;
  name: string;
  icon: string | null;
  totalVotes: number;
  ranking: RankedCar[];
}

/** REQ-VOTE-006, REQ-VOTE-008: ranking aut w kategoriach, liczba głosujących, remisy oznaczone. */
export async function getResults(
  db: Db,
  eventId: string,
  opts: { visibleOnly?: boolean } = {},
): Promise<{ voters: number; categories: CategoryResult[] }> {
  const [categories, counts, voters] = await Promise.all([
    db.votingCategory.findMany({ where: { eventId }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.vote.groupBy({ by: ["categoryId", "carId"], where: { category: { eventId } }, _count: { _all: true } }),
    db.$queryRaw<{ n: bigint }[]>`
      SELECT COUNT(DISTINCT COALESCE(v."userId", v.id)) AS n FROM "Vote" v
      JOIN "VotingCategory" c ON c.id = v."categoryId" WHERE c."eventId" = ${eventId}`,
  ]);
  const cars = await db.car.findMany({
    where: { eventId, ...(opts.visibleOnly ? publicCarWhere : {}) },
    select: { id: true, name: true, startNumber: true },
  });
  const carById = new Map(cars.map((c) => [c.id, c]));
  return {
    voters: Number(voters[0]?.n ?? 0),
    categories: categories.map((cat) => {
      const rows = counts
        .filter((c) => c.categoryId === cat.id && carById.has(c.carId))
        .map((c) => ({ carId: c.carId, votes: c._count._all }))
        .sort((a, b) => b.votes - a.votes || (carById.get(a.carId)?.name ?? "").localeCompare(carById.get(b.carId)?.name ?? "", "pl"));
      const ranking: RankedCar[] = [];
      rows.forEach((r, i) => {
        const rank = i > 0 && rows[i - 1].votes === r.votes ? ranking[i - 1].rank : i + 1;
        const car = carById.get(r.carId);
        ranking.push({ carId: r.carId, name: car?.name ?? "?", startNumber: car?.startNumber ?? null, votes: r.votes, rank, tied: false });
      });
      for (const r of ranking) r.tied = ranking.filter((x) => x.rank === r.rank).length > 1;
      return { categoryId: cat.id, name: cat.name, icon: cat.icon, totalVotes: rows.reduce((s, r) => s + r.votes, 0), ranking };
    }),
  };
}

/** REQ-VOTE-007: podium (top 3 miejsca, z remisami). */
export function podium(ranking: RankedCar[]): RankedCar[] {
  return ranking.filter((r) => r.rank <= 3);
}

/** REQ-VOTE-002: ręczne otwarcie / zamknięcie w dowolnym momencie (zamknięcie ucina też okno czasowe). */
export async function setVotingOpen(db: PrismaClient, eventId: string, open: boolean, ctx: AuditContext, now = new Date()) {
  const ev = await db.event.findUniqueOrThrow({ where: { id: eventId } });
  if (ev.status === "ARCHIVED") throw new DomainError("EventArchived");
  const data: { votingManualOpen: boolean; votingClosesAt?: Date } = { votingManualOpen: open };
  if (!open && isVotingOpen({ ...ev, votingManualOpen: false }, now)) data.votingClosesAt = now;
  const updated = await db.event.update({ where: { id: eventId }, data });
  await audit(db, ctx, open ? "voting.open" : "voting.close", "Event", eventId);
  return updated;
}

export async function setResultsPublished(db: PrismaClient, eventId: string, published: boolean, ctx: AuditContext) {
  await assertEventWritable(db, eventId);
  const updated = await db.event.update({ where: { id: eventId }, data: { resultsPublished: published } });
  await audit(db, ctx, published ? "results.publish" : "results.unpublish", "Event", eventId);
  return updated;
}

// ---------- kategorie (REQ-VOTE-001) ----------

export async function deleteCategory(db: PrismaClient, categoryId: string, confirmed: boolean, ctx: AuditContext) {
  const cat = await db.votingCategory.findUnique({ where: { id: categoryId }, include: { _count: { select: { votes: true } } } });
  if (!cat) throw new DomainError("NotFound");
  await assertEventWritable(db, cat.eventId);
  if (cat._count.votes > 0 && !confirmed) throw new DomainError("CategoryHasVotes", { votes: cat._count.votes });
  await db.votingCategory.delete({ where: { id: categoryId } });
  await audit(db, ctx, "category.delete", "VotingCategory", categoryId, { name: cat.name, votes: cat._count.votes });
  return cat;
}
