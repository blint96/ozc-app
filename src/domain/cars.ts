import type { PrismaClient } from "@prisma/client";
import { DomainError } from "./errors";
import { assertEventWritable } from "./guards";

async function assertCarWritable(db: PrismaClient, carId: string) {
  const car = await db.car.findUnique({ where: { id: carId }, select: { eventId: true } });
  if (!car) throw new DomainError("NotFound");
  await assertEventWritable(db, car.eventId);
}
import { audit, type AuditContext } from "@/server/audit";

export const MAX_CAR_PHOTOS = 10;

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
