"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/server/db";
import { getClientIp, requireAdmin } from "@/server/auth/current";
import {
  cancelReservation,
  createManualReservation,
  moveReservation,
  setAdminNote,
  setPaidAmount,
  setPayment,
  setReservationsLocked,
} from "@/domain/reservations";
import { formStr, toActionError, type ActionResult } from "@/server/action";
import { parseZlToGrosze } from "@/domain/payments";

async function adminCtx() {
  const admin = await requireAdmin();
  return { admin, ctx: { actorId: admin.id, ip: await getClientIp() } };
}

function done(eventId: string, message?: string): ActionResult {
  revalidatePath(`/admin/e/${eventId}/rezerwacje`);
  revalidatePath(`/e`, "layout");
  return { ok: true, message };
}

/** REQ-RES-008 */
export async function adminCancelAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const { admin, ctx } = await adminCtx();
    const r = await cancelReservation(db, { reservationId: formStr(fd, "reservationId"), actorId: admin.id, asAdmin: true }, ctx);
    return done(r.eventId, "Anulowano rezerwację.");
  } catch (e) {
    return toActionError(e);
  }
}

export async function adminMoveAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const { admin, ctx } = await adminCtx();
    const r = await moveReservation(
      db,
      { reservationId: formStr(fd, "reservationId"), newHouseId: formStr(fd, "houseId"), actorId: admin.id, asAdmin: true },
      ctx,
    );
    return done(r.eventId, "Przeniesiono.");
  } catch (e) {
    return toActionError(e);
  }
}

export async function adminPaymentAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const { ctx } = await adminCtx();
    const r = await setPayment(db, { reservationId: formStr(fd, "reservationId"), paid: formStr(fd, "paid") === "1" }, ctx);
    return done(r.eventId);
  } catch (e) {
    return toActionError(e);
  }
}

/** REQ-RES-014 */
export async function adminPaidAmountAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const { ctx } = await adminCtx();
    const amount = parseZlToGrosze(formStr(fd, "paidAmount"));
    if (amount === undefined) return { ok: false, error: "Podaj kwotę w zł, np. 150 lub 150,50" };
    const r = await setPaidAmount(db, { reservationId: formStr(fd, "reservationId"), amount }, ctx);
    return done(r.eventId, "Zapisano kwotę.");
  } catch (e) {
    return toActionError(e);
  }
}

export async function adminNoteAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const { ctx } = await adminCtx();
    const note = z.string().max(1000).parse(formStr(fd, "adminNote"));
    const r = await setAdminNote(db, { reservationId: formStr(fd, "reservationId"), note }, ctx);
    return done(r.eventId, "Zapisano notatkę.");
  } catch (e) {
    return toActionError(e);
  }
}

/** REQ-RES-010 */
export async function adminManualReservationAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const { ctx } = await adminCtx();
    const input = z
      .object({
        eventId: z.string().min(1),
        houseId: z.string().min(1, { error: "Wybierz domek" }),
        contactName: z.string().trim().min(2, { error: "Podaj imię / podpis widoczny w domku" }).max(60),
        contactInfo: z.string().trim().max(200).optional(),
      })
      .parse({
        eventId: formStr(fd, "eventId"),
        houseId: formStr(fd, "houseId"),
        contactName: formStr(fd, "contactName"),
        contactInfo: formStr(fd, "contactInfo"),
      });
    await createManualReservation(db, input, ctx);
    return done(input.eventId, `Dodano rezerwację dla „${input.contactName}”.`);
  } catch (e) {
    return toActionError(e);
  }
}

/** REQ-RES-013 */
export async function setReservationsLockedAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const { ctx } = await adminCtx();
    const eventId = formStr(fd, "eventId");
    await setReservationsLocked(db, eventId, formStr(fd, "locked") === "1", ctx);
    revalidatePath(`/admin/e/${eventId}`, "layout");
    return done(eventId);
  } catch (e) {
    return toActionError(e);
  }
}
