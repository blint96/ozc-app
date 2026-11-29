"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/server/db";
import { getClientIp, requireAdmin } from "@/server/auth/current";
import { addCarPhoto, approveCar, revokeCarApproval, createCar, updateCar, deleteCar, deleteCarPhoto, reorderCarPhotos, setMainCarPhoto, type CarData } from "@/domain/cars";
import { carFormSchema } from "@/lib/validation";
import { fileToBuffer, storeCarPhoto } from "@/server/uploads";
import { formBool, formStr, toActionError, type ActionResult } from "@/server/action";
import { DomainError } from "@/domain/errors";
import { assertEventWritable } from "@/domain/guards";

async function parseCar(fd: FormData): Promise<CarData> {
  const raw = carFormSchema.parse({
    name: formStr(fd, "name"),
    startNumber: formStr(fd, "startNumber"),
    ownerName: formStr(fd, "ownerName"),
    year: formStr(fd, "year"),
    description: formStr(fd, "description"),
    visible: formBool(fd, "visible"),
  });
  const ownerNick = formStr(fd, "ownerNick").trim();
  let ownerUserId: string | undefined;
  if (ownerNick) {
    const rows = await db.$queryRaw<{ id: string }[]>`SELECT id FROM "User" WHERE lower(nickname) = lower(${ownerNick}) AND "deletedAt" IS NULL`;
    if (!rows[0]) {
      throw new z.ZodError([{ code: "custom", path: ["ownerNick"], message: "Nie znaleziono uczestnika o takim nicku", input: ownerNick }]);
    }
    ownerUserId = rows[0].id;
  }
  return { ...raw, ownerUserId };
}

function refresh(eventId: string) {
  revalidatePath(`/admin/e/${eventId}/auta`, "layout");
  revalidatePath(`/e`, "layout");
}

/** REQ-CAR-001 */
export async function createCarAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let target: string;
  try {
    await requireAdmin();
    const eventId = formStr(fd, "eventId");
    const car = await createCar(db, eventId, await parseCar(fd));
    refresh(eventId);
    target = `/admin/e/${eventId}/auta/${car.id}?nowe=1`;
  } catch (e) {
    return toActionError(e);
  }
  redirect(target);
}

export async function updateCarAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const carId = formStr(fd, "carId");
    const data = await parseCar(fd);
    const car = await updateCar(db, carId, data);
    refresh(car.eventId);
    return { ok: true, message: "Zapisano." };
  } catch (e) {
    return toActionError(e);
  }
}

/** REQ-CAR-004 */
export async function deleteCarAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let eventId: string;
  try {
    const admin = await requireAdmin();
    const car = await deleteCar(db, formStr(fd, "carId"), formBool(fd, "confirmVotes"), { actorId: admin.id, ip: await getClientIp() });
    eventId = car.eventId;
    refresh(eventId);
  } catch (e) {
    return toActionError(e);
  }
  redirect(`/admin/e/${eventId}/auta`);
}

/** REQ-CAR-002, REQ-CAR-003: jedno zdjęcie na wywołanie (klient wysyła pliki kolejno — postęp, mniejsze żądania). */
export async function uploadCarPhotoAction(carId: string, fd: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const car = await db.car.findUnique({ where: { id: carId } });
    if (!car) throw new DomainError("NotFound");
    const file = fd.get("photo");
    if (!(file instanceof File) || file.size === 0) throw new DomainError("InvalidImage");
    const { full, thumb } = await storeCarPhoto(await fileToBuffer(file), car.eventId);
    await addCarPhoto(db, carId, { fullPath: full.path, thumbPath: thumb.path, width: full.width, height: full.height });
    refresh(car.eventId);
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

export async function reorderCarPhotosAction(carId: string, ids: string[]): Promise<ActionResult> {
  try {
    await requireAdmin();
    await reorderCarPhotos(db, carId, z.array(z.string()).max(20).parse(ids));
    const car = await db.car.findUniqueOrThrow({ where: { id: carId } });
    refresh(car.eventId);
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

export async function setMainPhotoAction(carId: string, photoId: string): Promise<ActionResult> {
  try {
    await requireAdmin();
    await setMainCarPhoto(db, carId, photoId);
    const car = await db.car.findUniqueOrThrow({ where: { id: carId } });
    refresh(car.eventId);
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

export async function deleteCarPhotoAction(carId: string, photoId: string): Promise<ActionResult> {
  try {
    await requireAdmin();
    await deleteCarPhoto(db, carId, photoId);
    const car = await db.car.findUniqueOrThrow({ where: { id: carId } });
    refresh(car.eventId);
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

export async function toggleCarVisibleAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const cur = await db.car.findUniqueOrThrow({ where: { id: formStr(fd, "carId") } });
    await assertEventWritable(db, cur.eventId);
    const car = await db.car.update({ where: { id: cur.id }, data: { visible: formStr(fd, "visible") === "1" } });
    refresh(car.eventId);
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

/** REQ-CAR-011: akceptacja zgłoszenia (także ponowna po cofnięciu — REQ-CAR-012). */
export async function approveCarAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    const car = await approveCar(db, formStr(fd, "carId"), { actorId: admin.id, ip: await getClientIp() });
    refresh(car.eventId);
    return { ok: true, message: "Auto zaakceptowane — jest widoczne w galerii." };
  } catch (e) {
    return toActionError(e);
  }
}

/** REQ-CAR-012: cofnięcie akceptacji z opcjonalnym powodem (głosy zostają w bazie). */
export async function revokeCarApprovalAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    const reason = z.string().trim().max(500, { error: "Powód może mieć max 500 znaków" }).parse(formStr(fd, "reason"));
    const car = await revokeCarApproval(db, formStr(fd, "carId"), reason || null, { actorId: admin.id, ip: await getClientIp() });
    refresh(car.eventId);
    return { ok: true, message: "Cofnięto akceptację — auto nie jest publiczne." };
  } catch (e) {
    return toActionError(e);
  }
}
