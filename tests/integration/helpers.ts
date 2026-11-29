import { db } from "@/server/db";
import { hashPassword } from "@/server/auth/password";
import type { Event, House, User } from "@prisma/client";

const TABLES = [
  "AuditLog",
  "OutboxEmail",
  "RateLimit",
  "Vote",
  "CarPhoto",
  "Car",
  "VotingCategory",
  "Reservation",
  "HousePhoto",
  "House",
  "MapPoi",
  "SiteMap",
  "Event",
  "Session",
  "User",
];

export async function resetDb() {
  await db.$executeRawUnsafe(`TRUNCATE ${TABLES.map((t) => `"${t}"`).join(", ")} CASCADE`);
}

let pwHash: string | null = null;
let counter = 0;

export async function makeUser(data: Partial<User> = {}): Promise<User> {
  pwHash ??= await hashPassword("Test-haslo-123!");
  counter++;
  return db.user.create({
    data: {
      email: data.email ?? `user${counter}-${Date.now()}@example.com`,
      nickname: data.nickname ?? `user${counter}_${Math.random().toString(36).slice(2, 8)}`,
      passwordHash: data.passwordHash ?? pwHash,
      role: data.role ?? "PARTICIPANT",
      mustChangePassword: data.mustChangePassword ?? false,
      firstName: data.firstName ?? null,
      lastName: data.lastName ?? null,
      phone: data.phone ?? null,
    },
  });
}
export const TEST_PASSWORD = "Test-haslo-123!";

const DAY = 86_400_000;
export async function makeEvent(data: Partial<Event> = {}): Promise<Event> {
  const now = Date.now();
  counter++;
  return db.event.create({
    data: {
      slug: data.slug ?? `ev-${counter}-${Math.random().toString(36).slice(2, 7)}`,
      name: data.name ?? `Zlot ${counter}`,
      startsAt: data.startsAt ?? new Date(now + 30 * DAY),
      endsAt: data.endsAt ?? new Date(now + 32 * DAY),
      status: data.status ?? "PUBLISHED",
      reservationOpensAt: data.reservationOpensAt === undefined ? new Date(now - DAY) : data.reservationOpensAt,
      reservationClosesAt: data.reservationClosesAt === undefined ? new Date(now + 10 * DAY) : data.reservationClosesAt,
      votingOpensAt: data.votingOpensAt ?? null,
      votingClosesAt: data.votingClosesAt ?? null,
      votingManualOpen: data.votingManualOpen ?? false,
      reservationsLocked: data.reservationsLocked ?? false,
      resultsPublished: data.resultsPublished ?? false,
      carSubmissionsEnabled: data.carSubmissionsEnabled ?? false,
    },
  });
}

export const SQUARE: [number, number][] = [
  [0.1, 0.1],
  [0.2, 0.1],
  [0.2, 0.2],
  [0.1, 0.2],
];

export async function makeHouse(eventId: string, data: Partial<House> = {}): Promise<House> {
  counter++;
  return db.house.create({
    data: {
      eventId,
      name: data.name ?? `Domek ${counter}`,
      capacity: data.capacity ?? 4,
      active: data.active ?? true,
      shape: SQUARE,
      pricePerSlot: data.pricePerSlot ?? null,
    },
  });
}
