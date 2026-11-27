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
import { assertEventWritable } from "@/domain/guards";

const MAX_HOUSE_PHOTOS = 5;

/** REQ-MAP-001 (+ REQ-MAP-009: podmiana obrazu z zachowaniem kształtów). */
export async function uploadMapAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    const eventId = formStr(fd, "eventId");
    await assertEventWritable(db, eventId);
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
    const house = await db.house.findUniqueOrThrow({ where: { id: houseId } });
    await assertEventWritable(db, house.eventId);
    const files = fd.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
    if (files.length > MAX_HOUSE_PHOTOS) throw new DomainError("TooManyPhotos", { max: MAX_HOUSE_PHOTOS });
    // przetwarzanie poza transakcją, zapis z blokadą wiersza domku (limit 5 także przy równoległych uploadach)
    const stored: { path: string }[] = [];
    for (const f of files) stored.push(await storeHousePhoto(await fileToBuffer(f), house.eventId));
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "House" WHERE id = ${houseId} FOR UPDATE`;
      const count = await tx.housePhoto.count({ where: { houseId } });
      if (count + stored.length > MAX_HOUSE_PHOTOS) throw new DomainError("TooManyPhotos", { max: MAX_HOUSE_PHOTOS });
      let order = count;
      for (const img of stored) await tx.housePhoto.create({ data: { houseId, path: img.path, sortOrder: order++ } });
    });
    revalidatePath(`/admin/e/${house.eventId}/mapa`);
    return { ok: true, message: `Dodano zdjęcia: ${files.length}.` };
  } catch (e) {
    return toActionError(e);
  }
}

export async function deleteHousePhotoAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const cur = await db.housePhoto.findUniqueOrThrow({ where: { id: formStr(fd, "photoId") }, include: { house: true } });
    await assertEventWritable(db, cur.house.eventId);
    const photo = await db.housePhoto.delete({ where: { id: cur.id }, include: { house: true } });
    revalidatePath(`/admin/e/${photo.house.eventId}/mapa`);
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}
