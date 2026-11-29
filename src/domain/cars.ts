import { Prisma, type PrismaClient } from "@prisma/client";
import { DomainError } from "./errors";
import { assertEventWritable } from "./guards";
import { enqueueEmail } from "@/server/mailer";
import { carApprovedEmail, carRevokedEmail } from "@/server/emails";

async function assertCarWritable(db: PrismaClient, carId: string) {
  const car = await db.car.findUnique({ where: { id: carId }, select: { eventId: true } });
  if (!car) throw new DomainError("NotFound");
  await assertEventWritable(db, car.eventId);
}
import { audit, type AuditContext } from "@/server/audit";

export const MAX_CAR_PHOTOS = 10;

/**
 * REQ-CAR-009, REQ-CAR-012: auto jest publiczne ⇔ `visible` i zaakceptowane.
 * Używać we WSZYSTKICH odczytach publicznych (galeria, strona auta, głosowanie, castVote, wyniki, QR).
 */
export const publicCarWhere = { visible: true, approval: "APPROVED" } as const satisfies Prisma.CarWhereInput;

export function isCarPublic(car: { visible: boolean; approval: string }): boolean {
  return car.visible && car.approval === "APPROVED";
}

export interface CarData {
  name: string;
  startNumber?: number;
  ownerName?: string;
  ownerUserId?: string;
  year?: number;
  description?: string;
  visible: boolean;
}

/** REQ-CAR-001, REQ-CAR-007 */
export async function createCar(db: PrismaClient, eventId: string, data: CarData) {
  await assertEventWritable(db, eventId);
  const last = await db.car.aggregate({ where: { eventId }, _max: { sortOrder: true } });
  return db.car.create({
    data: {
      eventId,
      name: data.name,
      startNumber: data.startNumber ?? null,
      ownerName: data.ownerName ?? null,
      ownerUserId: data.ownerUserId ?? null,
      year: data.year ?? null,
      description: data.description ?? null,
      visible: data.visible,
      sortOrder: (last._max.sortOrder ?? -1) + 1,
    },
  });
}

export async function updateCar(db: PrismaClient, carId: string, data: CarData) {
  await assertCarWritable(db, carId);
  return db.car.update({
    where: { id: carId },
    data: {
      name: data.name,
      startNumber: data.startNumber ?? null,
      ownerName: data.ownerName ?? null,
      ownerUserId: data.ownerUserId ?? null,
      year: data.year ?? null,
      description: data.description ?? null,
      visible: data.visible,
    },
  });
}

/** REQ-CAR-004: usunięcie auta z głosami wymaga potwierdzenia; głosy kasowane z wpisem do audit logu. */
export async function deleteCar(db: PrismaClient, carId: string, confirmed: boolean, ctx: AuditContext) {
  return db.$transaction(async (tx) => {
    const car = await tx.car.findUnique({ where: { id: carId }, include: { _count: { select: { votes: true } } } });
    if (!car) throw new DomainError("NotFound");
    await assertEventWritable(tx, car.eventId);
    if (car._count.votes > 0 && !confirmed) throw new DomainError("CarHasVotes", { votes: car._count.votes });
    if (car._count.votes > 0) {
      const votes = await tx.vote.findMany({ where: { carId }, select: { id: true, categoryId: true, userId: true } });
      await tx.vote.deleteMany({ where: { carId } });
      await audit(tx, ctx, "vote.deleteByCar", "Car", carId, { name: car.name, votes: votes.length });
    }
    await tx.car.delete({ where: { id: carId } });
    await audit(tx, ctx, "car.delete", "Car", carId, { name: car.name });
    return car;
  });
}

/** REQ-CAR-002: dodanie zdjęcia (max 10); pierwsze zdjęcie auta staje się główne. */
export async function addCarPhoto(
  db: PrismaClient,
  carId: string,
  photo: { fullPath: string; thumbPath: string; width: number; height: number },
) {
  await assertCarWritable(db, carId);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Car" WHERE id = ${carId} FOR UPDATE`;
    const existing = await tx.carPhoto.findMany({ where: { carId }, select: { sortOrder: true, isMain: true } });
    if (existing.length >= MAX_CAR_PHOTOS) throw new DomainError("TooManyPhotos", { max: MAX_CAR_PHOTOS });
    return tx.carPhoto.create({
      data: {
        carId,
        ...photo,
        sortOrder: existing.reduce((m, p) => Math.max(m, p.sortOrder), -1) + 1,
        isMain: !existing.some((p) => p.isMain),
      },
    });
  });
}

/** REQ-CAR-002: zmiana kolejności. */
export async function reorderCarPhotos(db: PrismaClient, carId: string, orderedIds: string[]) {
  await assertCarWritable(db, carId);
  const photos = await db.carPhoto.findMany({ where: { carId }, select: { id: true } });
  const known = new Set(photos.map((p) => p.id));
  if (orderedIds.length !== known.size || orderedIds.some((id) => !known.has(id))) throw new DomainError("ValidationFailed");
  await db.$transaction(orderedIds.map((id, i) => db.carPhoto.update({ where: { id }, data: { sortOrder: i } })));
}

/** REQ-CAR-002: wybór zdjęcia głównego. */
export async function setMainCarPhoto(db: PrismaClient, carId: string, photoId: string) {
  await assertCarWritable(db, carId);
  await db.$transaction([
    db.carPhoto.updateMany({ where: { carId }, data: { isMain: false } }),
    db.carPhoto.update({ where: { id: photoId, carId }, data: { isMain: true } }),
  ]);
}

export async function deleteCarPhoto(db: PrismaClient, carId: string, photoId: string) {
  await assertCarWritable(db, carId);
  await db.$transaction(async (tx) => {
    const p = await tx.carPhoto.delete({ where: { id: photoId, carId } });
    if (p.isMain) {
      const next = await tx.carPhoto.findFirst({ where: { carId }, orderBy: { sortOrder: "asc" } });
      if (next) await tx.carPhoto.update({ where: { id: next.id }, data: { isMain: true } });
    }
  });
}

/** Zdjęcie główne (lub pierwsze) — do miniatur. */
export function mainPhoto<T extends { isMain: boolean; sortOrder: number }>(photos: T[]): T | undefined {
  return photos.find((p) => p.isMain) ?? [...photos].sort((a, b) => a.sortOrder - b.sortOrder)[0];
}

// ---------- REQ-CAR-008…014: zgłoszenia aut przez uczestników ----------

export interface MyCarData {
  name: string;
  year?: number;
  description?: string;
}

function isUniqueViolation(e: unknown) {
  return (
    (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") ||
    (e instanceof Error && /car_one_submission|unique constraint/i.test(e.message))
  );
}

/**
 * REQ-CAR-008: uczestnik zgłasza jedno auto na wydarzenie (status PENDING — REQ-CAR-009).
 * Wymaga: wydarzenie PUBLISHED i włączone zgłoszenia (REQ-CAR-013).
 */
export async function submitCar(db: PrismaClient, eventId: string, userId: string, data: MyCarData, ctx: AuditContext) {
  const ev = await db.event.findUnique({ where: { id: eventId }, select: { status: true, carSubmissionsEnabled: true } });
  if (!ev) throw new DomainError("NotFound");
  if (ev.status === "ARCHIVED") throw new DomainError("EventArchived");
  if (ev.status !== "PUBLISHED" || !ev.carSubmissionsEnabled) throw new DomainError("SubmissionsClosed");
  if (await db.car.findFirst({ where: { eventId, submittedById: userId }, select: { id: true } })) {
    throw new DomainError("AlreadySubmitted");
  }
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { nickname: true } });
  try {
    return await db.$transaction(async (tx) => {
      const last = await tx.car.aggregate({ where: { eventId }, _max: { sortOrder: true } });
      const car = await tx.car.create({
        data: {
          eventId,
          name: data.name,
          year: data.year ?? null,
          description: data.description ?? null,
          ownerName: user.nickname,
          ownerUserId: userId,
          submittedById: userId,
          approval: "PENDING",
          visible: true,
          sortOrder: (last._max.sortOrder ?? -1) + 1,
        },
      });
      await audit(tx, ctx, "car.submit", "Car", car.id, { name: car.name });
      return car;
    });
  } catch (e) {
    // równoległe zgłoszenia — gwarancję daje indeks car_one_submission
    if (isUniqueViolation(e)) throw new DomainError("AlreadySubmitted");
    throw e;
  }
}

/** REQ-CAR-010, AC-CAR-011: edytować auto uczestnika może tylko autor zgłoszenia (admin — przez akcje admina). */
export async function assertCarOwner(db: PrismaClient, carId: string, userId: string) {
  const car = await db.car.findUnique({ where: { id: carId }, select: { submittedById: true, eventId: true } });
  if (!car) throw new DomainError("NotFound");
  if (car.submittedById !== userId) throw new DomainError("Forbidden");
  await assertEventWritable(db, car.eventId);
  return car;
}

/** Auto zgłoszone przez uczestnika w danym wydarzeniu (lub null). */
export function findMyCar(db: PrismaClient, eventId: string, userId: string) {
  return db.car.findFirst({
    where: { eventId, submittedById: userId },
    include: { photos: { orderBy: { sortOrder: "asc" } }, _count: { select: { votes: true } } },
  });
}

/**
 * REQ-CAR-010: edycja danych przez właściciela. Nie zmienia statusu akceptacji
 * (decyzja właściciela produktu, Q10) ani pól zarządzanych przez admina (numer, widoczność).
 * Działa także przy wyłączonych zgłoszeniach (REQ-CAR-013).
 */
export async function updateMyCar(db: PrismaClient, carId: string, userId: string, data: MyCarData) {
  await assertCarOwner(db, carId, userId);
  return db.car.update({
    where: { id: carId },
    data: { name: data.name, year: data.year ?? null, description: data.description ?? null },
  });
}

/** REQ-CAR-010: właściciel usuwa auto, dopóki nie ma głosów. */
export async function deleteMyCar(db: PrismaClient, carId: string, userId: string, ctx: AuditContext) {
  await assertCarOwner(db, carId, userId);
  return db.$transaction(async (tx) => {
    const car = await tx.car.findUniqueOrThrow({ where: { id: carId }, include: { _count: { select: { votes: true } } } });
    if (car._count.votes > 0) throw new DomainError("CarHasVotes", { votes: car._count.votes });
    await tx.car.delete({ where: { id: carId } });
    await audit(tx, ctx, "car.deleteByOwner", "Car", carId, { name: car.name });
    return car;
  });
}

async function notifySubmitter(
  tx: Prisma.TransactionClient,
  car: { name: string; submittedById: string | null; eventId: string },
  build: (c: { to: string; nickname: string; eventName: string; eventSlug: string; carName: string }) => import("@/server/mailer").EmailMessage,
) {
  if (!car.submittedById) return;
  const [user, ev] = await Promise.all([
    tx.user.findUnique({ where: { id: car.submittedById } }),
    tx.event.findUniqueOrThrow({ where: { id: car.eventId } }),
  ]);
  if (!user || user.deletedAt) return;
  await enqueueEmail(tx, build({ to: user.email, nickname: user.nickname, eventName: ev.name, eventSlug: ev.slug, carName: car.name }));
}

/** REQ-CAR-011, REQ-CAR-012: akceptacja (także ponowna po cofnięciu) — głosy wracają do wyników. */
export async function approveCar(db: PrismaClient, carId: string, ctx: AuditContext, now = new Date()) {
  await assertCarWritable(db, carId);
  return db.$transaction(async (tx) => {
    const car = await tx.car.update({
      where: { id: carId },
      data: { approval: "APPROVED", approvedAt: now, approvedById: ctx.actorId, revokeReason: null },
    });
    await audit(tx, ctx, "car.approve", "Car", carId, { name: car.name });
    await notifySubmitter(tx, car, carApprovedEmail);
    return car;
  });
}

/** REQ-CAR-012: cofnięcie akceptacji — auto przestaje być publiczne, głosy ZOSTAJĄ w bazie. */
export async function revokeCarApproval(db: PrismaClient, carId: string, reason: string | null, ctx: AuditContext) {
  await assertCarWritable(db, carId);
  return db.$transaction(async (tx) => {
    const car = await tx.car.update({
      where: { id: carId },
      data: { approval: "REVOKED", revokeReason: reason || null },
    });
    await audit(tx, ctx, "car.revoke", "Car", carId, { name: car.name, reason: reason || null });
    await notifySubmitter(tx, car, (c) => carRevokedEmail({ ...c, reason: car.revokeReason }));
    return car;
  });
}
