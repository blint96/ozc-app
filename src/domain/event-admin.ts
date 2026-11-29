import { Prisma, type Event, type EventStatus } from "@prisma/client";
import type { Db } from "@/server/db";
import { DomainError } from "./errors";

export interface EventData {
  name: string;
  slug: string;
  description?: string | null;
  location?: string | null;
  terms?: string | null;
  startsAt: Date;
  endsAt: Date;
  status: EventStatus;
  reservationOpensAt?: Date | null;
  reservationClosesAt?: Date | null;
  votingOpensAt?: Date | null;
  votingClosesAt?: Date | null;
  carSubmissionsEnabled?: boolean; // REQ-CAR-013
}

function mapSlugError(e: unknown): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new DomainError("SlugTaken");
  throw e;
}

function validateDates(d: EventData) {
  const errs: Record<string, string> = {};
  if (d.endsAt < d.startsAt) errs.endsAt = "Koniec nie może być przed początkiem";
  if (d.reservationOpensAt && d.reservationClosesAt && d.reservationClosesAt <= d.reservationOpensAt)
    errs.reservationClosesAt = "Zamknięcie zapisów musi być po otwarciu";
  if (d.votingOpensAt && d.votingClosesAt && d.votingClosesAt <= d.votingOpensAt)
    errs.votingClosesAt = "Zamknięcie głosowania musi być po otwarciu";
  if (Object.keys(errs).length) throw new DomainError("ValidationFailed", { fieldErrors: errs });
}

/** REQ-EVT-001, REQ-EVT-002 */
export async function createEvent(db: Db, data: EventData): Promise<Event> {
  validateDates(data);
  if (await db.event.findUnique({ where: { slug: data.slug } })) throw new DomainError("SlugTaken");
  try {
    return await db.event.create({ data });
  } catch (e) {
    mapSlugError(e);
  }
}

export async function updateEvent(db: Db, id: string, data: EventData): Promise<Event> {
  validateDates(data);
  const other = await db.event.findUnique({ where: { slug: data.slug } });
  if (other && other.id !== id) throw new DomainError("SlugTaken");
  try {
    return await db.event.update({ where: { id }, data });
  } catch (e) {
    mapSlugError(e);
  }
}

/** REQ-EVT-001: usunąć można tylko DRAFT bez rezerwacji. */
export async function deleteEvent(db: Db, id: string) {
  const ev = await db.event.findUniqueOrThrow({ where: { id }, include: { _count: { select: { reservations: true } } } });
  if (ev.status !== "DRAFT" || ev._count.reservations > 0) throw new DomainError("EventNotDeletable");
  await db.event.delete({ where: { id } });
}

/**
 * REQ-EVT-007: duplikacja — kopiuje mapę (z POI), domki (ceny, sloty, kształty, zdjęcia), kategorie.
 * Nie kopiuje rezerwacji, aut ani głosów. Nowe wydarzenie = DRAFT, bez okien czasowych.
 */
export async function duplicateEvent(
  db: Prisma.TransactionClient | import("@prisma/client").PrismaClient,
  sourceId: string,
  target: { name: string; slug: string },
): Promise<Event> {
  if (await db.event.findUnique({ where: { slug: target.slug } })) throw new DomainError("SlugTaken");
  const run = async (tx: Prisma.TransactionClient) => {
    const src = await tx.event.findUniqueOrThrow({
      where: { id: sourceId },
      include: { map: { include: { pois: true } }, houses: { include: { photos: true } }, categories: true },
    });
    const created = await tx.event.create({
      data: {
        name: target.name,
        slug: target.slug,
        description: src.description,
        location: src.location,
        coverImage: src.coverImage,
        terms: src.terms,
        carSubmissionsEnabled: src.carSubmissionsEnabled,
        startsAt: src.startsAt,
        endsAt: src.endsAt,
        status: "DRAFT",
      },
    });
    if (src.map) {
      await tx.siteMap.create({
        data: {
          eventId: created.id,
          imagePath: src.map.imagePath,
          width: src.map.width,
          height: src.map.height,
          pois: {
            create: src.map.pois.map((p) => ({ label: p.label, icon: p.icon, shape: p.shape as Prisma.InputJsonValue })),
          },
        },
      });
    }
    for (const h of src.houses) {
      await tx.house.create({
        data: {
          eventId: created.id,
          name: h.name,
          description: h.description,
          capacity: h.capacity,
          minOccupancy: h.minOccupancy,
          pricePerSlot: h.pricePerSlot,
          active: h.active,
          shape: h.shape as Prisma.InputJsonValue,
          sortOrder: h.sortOrder,
          photos: { create: h.photos.map((p) => ({ path: p.path, sortOrder: p.sortOrder })) },
        },
      });
    }
    for (const c of src.categories) {
      await tx.votingCategory.create({
        data: { eventId: created.id, name: c.name, description: c.description, icon: c.icon, sortOrder: c.sortOrder },
      });
    }
    return created;
  };
  try {
    if ("$transaction" in db) return await db.$transaction(run);
    return await run(db);
  } catch (e) {
    mapSlugError(e);
  }
}
