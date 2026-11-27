import { Prisma, type PrismaClient, type Reservation } from "@prisma/client";
import { DomainError } from "./errors";
import { canParticipantCancel, isReservationWindowOpen } from "./events";
import { paymentStatusForAmount } from "./payments";
import { audit, type AuditContext } from "@/server/audit";
import { enqueueEmail } from "@/server/mailer";
import { reservationCancelledEmail, reservationConfirmedEmail, reservationMovedEmail } from "@/server/emails";

type Tx = Prisma.TransactionClient;

/** Transakcje rezerwacji: krótkie, ale przy szczycie zapisów mogą czekać na blokadę. */
const TX_OPTS = { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, maxWait: 15_000, timeout: 20_000 };

interface LockedHouse {
  id: string;
  eventId: string;
  name: string;
  capacity: number;
  active: boolean;
}

/** D2: blokada wiersza domku serializuje rezerwacje tego samego domku. */
async function lockHouses(tx: Tx, eventId: string, houseIds: string[]): Promise<Map<string, LockedHouse>> {
  const sorted = [...new Set(houseIds)].sort(); // stała kolejność → brak deadlocków
  const out = new Map<string, LockedHouse>();
  for (const id of sorted) {
    const rows = await tx.$queryRaw<LockedHouse[]>`
      SELECT id, "eventId", name, capacity, active FROM "House"
      WHERE id = ${id} AND "eventId" = ${eventId} FOR UPDATE`;
    if (!rows[0]) throw new DomainError("NotFound");
    out.set(id, rows[0]);
  }
  return out;
}

async function takenSlots(tx: Tx, houseId: string): Promise<number> {
  return tx.reservation.count({ where: { houseId, status: "CONFIRMED" } });
}

async function loadEvent(tx: Tx, eventId: string) {
  const ev = await tx.event.findUnique({ where: { id: eventId } });
  if (!ev) throw new DomainError("NotFound");
  return ev;
}

function assertNotArchived(ev: { status: string }) {
  if (ev.status === "ARCHIVED") throw new DomainError("EventArchived");
}

/** REQ-RES-013: blokada admina ma pierwszeństwo przed oknem zapisów / terminem anulowania (czytelny komunikat). */
function assertNotLocked(ev: { reservationsLocked: boolean }) {
  if (ev.reservationsLocked) throw new DomainError("ReservationsLocked");
}

function isUniqueViolation(e: unknown) {
  return (
    (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") ||
    (e instanceof Error && /one_active_reservation|unique constraint/i.test(e.message))
  );
}

/**
 * REQ-RES-001…004: rezerwacja 1 slotu.
 * AC-RES-002/003: przy równoległych próbach nigdy nie przekracza pojemności.
 */
export async function reserve(
  db: PrismaClient,
  input: { eventId: string; houseId: string; userId: string; notes?: string | null },
  ctx: AuditContext,
  now = new Date(),
): Promise<Reservation> {
  try {
    return await db.$transaction(async (tx) => {
      const ev = await loadEvent(tx, input.eventId);
      assertNotArchived(ev);
      assertNotLocked(ev);
      if (!isReservationWindowOpen(ev, now)) throw new DomainError("WindowClosed");
      const houses = await lockHouses(tx, input.eventId, [input.houseId]);
      const house = houses.get(input.houseId)!;
      if (!house.active) throw new DomainError("HouseInactive");
      const existing = await tx.reservation.findFirst({
        where: { userId: input.userId, eventId: input.eventId, status: "CONFIRMED" },
      });
      if (existing) throw new DomainError("AlreadyReserved", { houseId: existing.houseId });
      if ((await takenSlots(tx, house.id)) >= house.capacity) throw new DomainError("HouseFull");
      const r = await tx.reservation.create({
        data: { eventId: input.eventId, houseId: house.id, userId: input.userId, notes: input.notes || null },
      });
      await audit(tx, ctx, "reservation.create", "Reservation", r.id, { houseId: house.id, house: house.name });
      const user = await tx.user.findUniqueOrThrow({ where: { id: input.userId } });
      await enqueueEmail(
        tx,
        reservationConfirmedEmail({
          to: user.email,
          nickname: user.nickname,
          eventName: ev.name,
          eventSlug: ev.slug,
          houseName: house.name,
          reservationClosesAt: ev.reservationClosesAt,
        }),
      );
      return r;
    }, TX_OPTS);
  } catch (e) {
    if (isUniqueViolation(e)) throw new DomainError("AlreadyReserved");
    throw e;
  }
}

/**
 * REQ-RES-005 / AC-RES-005: uczestnik anuluje swoją rezerwację do terminu anulowania;
 * admin (REQ-RES-008) — zawsze (poza wydarzeniem zarchiwizowanym).
 */
export async function cancelReservation(
  db: PrismaClient,
  input: { reservationId: string; actorId: string; asAdmin: boolean },
  ctx: AuditContext,
  now = new Date(),
): Promise<Reservation> {
  return db.$transaction(async (tx) => {
    const r = await tx.reservation.findUnique({
      where: { id: input.reservationId },
      include: { event: true, house: true, user: true },
    });
    if (!r) throw new DomainError("NotFound");
    if (!input.asAdmin && r.userId !== input.actorId) throw new DomainError("NotOwner");
    if (r.status !== "CONFIRMED") throw new DomainError("NoReservation");
    assertNotArchived(r.event);
    if (!input.asAdmin) assertNotLocked(r.event);
    if (!input.asAdmin && !canParticipantCancel(r.event, now)) throw new DomainError("DeadlinePassed");
    await lockHouses(tx, r.eventId, [r.houseId]);
    const updated = await tx.reservation.update({
      where: { id: r.id },
      data: { status: "CANCELLED", cancelledAt: now, cancelledById: input.actorId },
    });
    await audit(tx, ctx, "reservation.cancel", "Reservation", r.id, {
      houseId: r.houseId,
      house: r.house.name,
      byAdmin: input.asAdmin,
    });
    if (r.user) {
      await enqueueEmail(
        tx,
        reservationCancelledEmail({
          to: r.user.email,
          nickname: r.user.nickname,
          eventName: r.event.name,
          eventSlug: r.event.slug,
          houseName: r.house.name,
          byAdmin: input.asAdmin,
        }),
      );
    }
    return updated;
  }, TX_OPTS);
}

/**
 * REQ-RES-006 (uczestnik, w oknie zapisów) i REQ-RES-008 (admin, bez okna): zmiana domku atomowo.
 * AC-RES-006: jeśli nowy domek pełny — stara rezerwacja pozostaje nienaruszona.
 */
export async function moveReservation(
  db: PrismaClient,
  input: { reservationId: string; newHouseId: string; actorId: string; asAdmin: boolean },
  ctx: AuditContext,
  now = new Date(),
): Promise<Reservation> {
  return db.$transaction(async (tx) => {
    const r = await tx.reservation.findUnique({
      where: { id: input.reservationId },
      include: { event: true, house: true, user: true },
    });
    if (!r) throw new DomainError("NotFound");
    if (!input.asAdmin && r.userId !== input.actorId) throw new DomainError("NotOwner");
    if (r.status !== "CONFIRMED") throw new DomainError("NoReservation");
    assertNotArchived(r.event);
    if (!input.asAdmin) assertNotLocked(r.event);
    if (!input.asAdmin && !isReservationWindowOpen(r.event, now)) throw new DomainError("WindowClosed");
    if (r.houseId === input.newHouseId) throw new DomainError("SameHouse");
    const houses = await lockHouses(tx, r.eventId, [r.houseId, input.newHouseId]);
    const target = houses.get(input.newHouseId)!;
    if (!target.active && !input.asAdmin) throw new DomainError("HouseInactive");
    if ((await takenSlots(tx, target.id)) >= target.capacity) throw new DomainError("HouseFull");
    // ponowne sprawdzenie statusu po blokadzie (równoległe anulowanie)
    const fresh = await tx.reservation.findUniqueOrThrow({ where: { id: r.id } });
    if (fresh.status !== "CONFIRMED") throw new DomainError("NoReservation");
    // REQ-RES-014: przy wpisanej kwocie status zależy od ceny nowego domku
    let paymentData = {};
    if (fresh.paidAmount !== null) {
      const { pricePerSlot } = await tx.house.findUniqueOrThrow({ where: { id: target.id }, select: { pricePerSlot: true } });
      paymentData = { paymentStatus: paymentStatusForAmount(pricePerSlot, fresh.paidAmount) };
    }
    const updated = await tx.reservation.update({ where: { id: r.id }, data: { houseId: target.id, ...paymentData } });
    await audit(tx, ctx, "reservation.move", "Reservation", r.id, {
      from: r.house.name,
      to: target.name,
      fromHouseId: r.houseId,
      toHouseId: target.id,
      byAdmin: input.asAdmin,
    });
    if (r.user && input.asAdmin) {
      await enqueueEmail(
        tx,
        reservationMovedEmail({
          to: r.user.email,
          nickname: r.user.nickname,
          eventName: r.event.name,
          eventSlug: r.event.slug,
          houseName: target.name,
          fromHouse: r.house.name,
        }),
      );
    }
    return updated;
  }, TX_OPTS);
}

/**
 * REQ-RES-008: oznaczanie płatności (z datą oznaczenia).
 * REQ-RES-014: „opłacone” wpisuje pełną cenę slotu, „cofnij” czyści kwotę.
 */
export async function setPayment(
  db: PrismaClient,
  input: { reservationId: string; paid: boolean },
  ctx: AuditContext,
  now = new Date(),
) {
  return db.$transaction(async (tx) => {
    const r = await tx.reservation.findUnique({ where: { id: input.reservationId }, include: { event: true, house: true } });
    if (!r) throw new DomainError("NotFound");
    assertNotArchived(r.event);
    const updated = await tx.reservation.update({
      where: { id: r.id },
      data: {
        paymentStatus: input.paid ? "PAID" : "UNPAID",
        paidAt: input.paid ? now : null,
        paidAmount: input.paid ? (r.house.pricePerSlot ?? r.paidAmount) : null,
      },
    });
    await audit(tx, ctx, input.paid ? "reservation.paid" : "reservation.unpaid", "Reservation", r.id);
    return updated;
  });
}

/** REQ-RES-014: kwota wpłaty (grosze; null = brak informacji). Status płatności wynika z kwoty i ceny domku. */
export async function setPaidAmount(
  db: PrismaClient,
  input: { reservationId: string; amount: number | null },
  ctx: AuditContext,
  now = new Date(),
) {
  return db.$transaction(async (tx) => {
    const r = await tx.reservation.findUnique({ where: { id: input.reservationId }, include: { event: true, house: true } });
    if (!r) throw new DomainError("NotFound");
    assertNotArchived(r.event);
    const paymentStatus = paymentStatusForAmount(r.house.pricePerSlot, input.amount);
    const updated = await tx.reservation.update({
      where: { id: r.id },
      data: {
        paidAmount: input.amount,
        paymentStatus,
        // data ostatniej wpłaty: przy każdej zmianie dodatniej kwoty
        paidAt: input.amount !== null && input.amount > 0 ? (input.amount === r.paidAmount ? r.paidAt : now) : null,
      },
    });
    await audit(tx, ctx, "reservation.amount", "Reservation", r.id, { amount: input.amount, price: r.house.pricePerSlot });
    return updated;
  });
}

/** REQ-RES-008: notatka admina. */
export async function setAdminNote(db: PrismaClient, input: { reservationId: string; note: string | null }, ctx: AuditContext) {
  return db.$transaction(async (tx) => {
    const cur = await tx.reservation.findUnique({ where: { id: input.reservationId }, include: { event: true } });
    if (!cur) throw new DomainError("NotFound");
    assertNotArchived(cur.event);
    const r = await tx.reservation.update({ where: { id: input.reservationId }, data: { adminNote: input.note || null } });
    await audit(tx, ctx, "reservation.note", "Reservation", r.id, { note: input.note });
    return r;
  });
}

/**
 * REQ-RES-010: ręczna rezerwacja admina dla osoby bez konta — z pominięciem okna zapisów,
 * ale z kontrolą slotów (także w domkach nieaktywnych, np. dla organizatorów).
 */
export async function createManualReservation(
  db: PrismaClient,
  input: { eventId: string; houseId: string; contactName: string; contactInfo?: string | null; adminNote?: string | null },
  ctx: AuditContext,
): Promise<Reservation> {
  return db.$transaction(async (tx) => {
    const ev = await loadEvent(tx, input.eventId);
    assertNotArchived(ev);
    const houses = await lockHouses(tx, input.eventId, [input.houseId]);
    const house = houses.get(input.houseId)!;
    if ((await takenSlots(tx, house.id)) >= house.capacity) throw new DomainError("HouseFull");
    const r = await tx.reservation.create({
      data: {
        eventId: input.eventId,
        houseId: house.id,
        userId: null,
        contactName: input.contactName.trim(),
        contactInfo: input.contactInfo?.trim() || null,
        adminNote: input.adminNote?.trim() || null,
      },
    });
    await audit(tx, ctx, "reservation.createManual", "Reservation", r.id, {
      houseId: house.id,
      house: house.name,
      contactName: r.contactName,
    });
    return r;
  }, TX_OPTS);
}

/** REQ-RES-013: ręczna blokada / odblokowanie zmian w rezerwacjach dla uczestników. */
export async function setReservationsLocked(db: PrismaClient, eventId: string, locked: boolean, ctx: AuditContext) {
  const ev = await db.event.findUnique({ where: { id: eventId } });
  if (!ev) throw new DomainError("NotFound");
  assertNotArchived(ev);
  const updated = await db.event.update({ where: { id: eventId }, data: { reservationsLocked: locked } });
  await audit(db, ctx, locked ? "reservations.lock" : "reservations.unlock", "Event", eventId);
  return updated;
}
