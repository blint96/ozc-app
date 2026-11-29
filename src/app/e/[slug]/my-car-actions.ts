"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/server/db";
import { getClientIp, requireUser } from "@/server/auth/current";
import {
  addCarPhoto,
  assertCarOwner,
  deleteCarPhoto,
  deleteMyCar,
  reorderCarPhotos,
  setMainCarPhoto,
  submitCar,
  updateMyCar,
  type MyCarData,
} from "@/domain/cars";
import { DomainError } from "@/domain/errors";
import { myCarFormSchema } from "@/lib/validation";
import { fileToBuffer, storeCarPhoto } from "@/server/uploads";
import { consumeRateLimit, RULES } from "@/server/rate-limit";
import { formStr, toActionError, type ActionResult } from "@/server/action";

/** REQ-CAR-008…010: akcje uczestnika na własnym aucie. Autoryzacja: zalogowany + autor zgłoszenia. */

function parse(fd: FormData): MyCarData {
  return myCarFormSchema.parse({ name: formStr(fd, "name"), year: formStr(fd, "year"), description: formStr(fd, "description") });
}

async function refresh(eventId: string) {
  const ev = await db.event.findUnique({ where: { id: eventId }, select: { slug: true } });
  if (ev) revalidatePath(`/e/${ev.slug}`, "layout");
  revalidatePath(`/admin/e/${eventId}/auta`, "layout");
}

/** REQ-CAR-008 */
export async function submitCarAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let slug: string;
  try {
    const user = await requireUser();
    const ev = await db.event.findUnique({ where: { id: formStr(fd, "eventId") }, select: { id: true, slug: true } });
    if (!ev) throw new DomainError("NotFound");
    await submitCar(db, ev.id, user.id, parse(fd), { actorId: user.id, ip: await getClientIp() });
    await refresh(ev.id);
    slug = ev.slug;
  } catch (e) {
    return toActionError(e);
  }
  redirect(`/e/${slug}/moje-auto?nowe=1`);
}

/** REQ-CAR-010: edycja nie zmienia statusu akceptacji. */
export async function updateMyCarAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const car = await updateMyCar(db, formStr(fd, "carId"), user.id, parse(fd));
    await refresh(car.eventId);
    return { ok: true, message: "Zapisano." };
  } catch (e) {
    return toActionError(e);
  }
}

/** REQ-CAR-010: usunięcie możliwe, dopóki auto nie ma głosów. */
export async function deleteMyCarAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let slug: string;
  try {
    const user = await requireUser();
    const car = await deleteMyCar(db, formStr(fd, "carId"), user.id, { actorId: user.id, ip: await getClientIp() });
    await refresh(car.eventId);
    slug = (await db.event.findUniqueOrThrow({ where: { id: car.eventId }, select: { slug: true } })).slug;
  } catch (e) {
    return toActionError(e);
  }
  redirect(`/e/${slug}/moje-auto?usunieto=1`);
}

/** REQ-CAR-010 (limity i przetwarzanie jak REQ-CAR-002/003), AC-CAR-011. */
export async function uploadMyCarPhotoAction(carId: string, fd: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const car = await assertCarOwner(db, carId, user.id);
    const rl = await consumeRateLimit(db, RULES.carPhotoUser(user.id));
    if (rl.blocked) throw new DomainError("RateLimited", { retryAfterSec: rl.retryAfterSec });
    const file = fd.get("photo");
    if (!(file instanceof File) || file.size === 0) throw new DomainError("InvalidImage");
    const { full, thumb } = await storeCarPhoto(await fileToBuffer(file), car.eventId);
    await addCarPhoto(db, carId, { fullPath: full.path, thumbPath: thumb.path, width: full.width, height: full.height });
    await refresh(car.eventId);
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

export async function reorderMyCarPhotosAction(carId: string, ids: string[]): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const car = await assertCarOwner(db, carId, user.id);
    await reorderCarPhotos(db, carId, z.array(z.string()).max(20).parse(ids));
    await refresh(car.eventId);
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

export async function setMainMyCarPhotoAction(carId: string, photoId: string): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const car = await assertCarOwner(db, carId, user.id);
    await setMainCarPhoto(db, carId, photoId);
    await refresh(car.eventId);
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

export async function deleteMyCarPhotoAction(carId: string, photoId: string): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const car = await assertCarOwner(db, carId, user.id);
    await deleteCarPhoto(db, carId, photoId);
    await refresh(car.eventId);
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}
