"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { getClientIp, requireAdmin } from "@/server/auth/current";
import { saveMapShapes } from "@/domain/map";
import { saveMapSchema } from "@/lib/validation";
import { fileToBuffer, storeHousePhoto, storeMapImage } from "@/server/uploads";
import { audit } from "@/server/audit";
import { formStr, toActionError, type ActionResult } from "@/server/action";
import { DomainError } from "@/domain/errors";

const MAX_HOUSE_PHOTOS = 5;

/** REQ-MAP-001 (+ REQ-MAP-009: podmiana obrazu z zachowaniem kształtów). */
export async function uploadMapAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    const eventId = formStr(fd, "eventId");
    const file = fd.get("image");
    if (!(file instanceof File) || file.size === 0) throw new DomainError("InvalidImage");
    const img = await storeMapImage(await fileToBuffer(file), eventId);
    await db.siteMap.upsert({
      where: { eventId },
      update: { imagePath: img.path, width: img.width, height: img.height },
      create: { eventId, imagePath: img.path, width: img.width, height: img.height },
    });
    await audit(db, { actorId: admin.id, ip: await getClientIp() }, "map.upload", "Event", eventId, { path: img.path });
    revalidatePath(`/admin/e/${eventId}/mapa`);
    return { ok: true, message: "Wgrano plan ośrodka." };
  } catch (e) {
    return toActionError(e);
  }
}

/** REQ-MAP-002…006: zapis wszystkich kształtów jedną akcją. */
export async function saveMapAction(eventId: string, payload: unknown): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    const input = saveMapSchema.parse(payload);
    const saved = await saveMapShapes(db, eventId, input);
    await audit(db, { actorId: admin.id, ip: await getClientIp() }, "map.save", "Event", eventId, {
      houses: saved.length,
      pois: input.pois.length,
    });
    revalidatePath(`/admin/e/${eventId}/mapa`);
    revalidatePath(`/e`, "layout");
    return { ok: true, message: `Zapisano mapę (${saved.length} domków).` };
  } catch (e) {
    return toActionError(e);
  }
}

/** REQ-MAP-004: zdjęcia domku (0–5). */
export async function uploadHousePhotosAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const houseId = formStr(fd, "houseId");
    const house = await db.house.findUniqueOrThrow({ where: { id: houseId }, include: { _count: { select: { photos: true } } } });
    const files = fd.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
    if (house._count.photos + files.length > MAX_HOUSE_PHOTOS) throw new DomainError("TooManyPhotos", { max: MAX_HOUSE_PHOTOS });
    let order = house._count.photos;
    for (const f of files) {
      const img = await storeHousePhoto(await fileToBuffer(f), house.eventId);
      await db.housePhoto.create({ data: { houseId, path: img.path, sortOrder: order++ } });
    }
    revalidatePath(`/admin/e/${house.eventId}/mapa`);
    return { ok: true, message: `Dodano zdjęcia: ${files.length}.` };
  } catch (e) {
    return toActionError(e);
  }
}

export async function deleteHousePhotoAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const photo = await db.housePhoto.delete({ where: { id: formStr(fd, "photoId") }, include: { house: true } });
    revalidatePath(`/admin/e/${photo.house.eventId}/mapa`);
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}
