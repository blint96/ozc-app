"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { getClientIp, requireUser } from "@/server/auth/current";
import { cancelReservation, moveReservation, reserve } from "@/domain/reservations";
import { reserveSchema } from "@/lib/validation";
import { formBool, formStr, toActionError, type ActionResult } from "@/server/action";
import { DomainError } from "@/domain/errors";

/** REQ-RES-001…004 */
export async function reserveAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const eventId = formStr(fd, "eventId");
    const input = reserveSchema.parse({
      houseId: formStr(fd, "houseId"),
      notes: formStr(fd, "notes"),
      acceptTerms: formBool(fd, "acceptTerms"),
    });
    await reserve(db, { eventId, houseId: input.houseId, userId: user.id, notes: input.notes }, { actorId: user.id, ip: await getClientIp() });
    revalidatePath(`/e`, "layout");
    return { ok: true, message: "Zarezerwowano miejsce! Szczegóły znajdziesz w „Moja rezerwacja”." };
  } catch (e) {
    return toActionError(e);
  }
}

/** REQ-RES-006 / AC-RES-004: przeniesienie własnej rezerwacji do innego domku. */
export async function moveMyReservationAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const r = await db.reservation.findFirst({
      where: { id: formStr(fd, "reservationId"), userId: user.id, status: "CONFIRMED" },
    });
    if (!r) throw new DomainError("NoReservation");
    await moveReservation(
      db,
      { reservationId: r.id, newHouseId: formStr(fd, "houseId"), actorId: user.id, asAdmin: false },
      { actorId: user.id, ip: await getClientIp() },
    );
    revalidatePath(`/e`, "layout");
    return { ok: true, message: "Przeniesiono Cię do nowego domku." };
  } catch (e) {
    return toActionError(e);
  }
}

/** REQ-RES-005 */
export async function cancelMyReservationAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let slug: string;
  try {
    const user = await requireUser();
    const r = await cancelReservation(
      db,
      { reservationId: formStr(fd, "reservationId"), actorId: user.id, asAdmin: false },
      { actorId: user.id, ip: await getClientIp() },
    );
    slug = (await db.event.findUniqueOrThrow({ where: { id: r.eventId } })).slug;
    revalidatePath(`/e`, "layout");
  } catch (e) {
    return toActionError(e);
  }
  redirect(`/e/${slug}/moja-rezerwacja?anulowano=1`);
}
