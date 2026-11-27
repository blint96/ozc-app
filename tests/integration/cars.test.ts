import { beforeEach, describe, expect, test } from "vitest";
import { db } from "@/server/db";
import { resetDb, makeEvent, makeUser } from "./helpers";
import { addCarPhoto, createCar, deleteCar, deleteCarPhoto, reorderCarPhotos, setMainCarPhoto } from "@/domain/cars";

beforeEach(resetDb);
const ph = (n: number) => ({ fullPath: `e/full${n}.webp`, thumbPath: `e/thumb${n}.webp`, width: 1920, height: 1280 });

describe("auta", () => {
  test("AC-CAR-001 / REQ-CAR-002: 6 zdjęć, pierwsze główne; max 10", async () => {
    const ev = await makeEvent();
    const car = await createCar(db, ev.id, { name: "Toyota Supra MK4", visible: true, year: 1997 });
    for (let i = 0; i < 6; i++) await addCarPhoto(db, car.id, ph(i));
    const photos = await db.carPhoto.findMany({ where: { carId: car.id }, orderBy: { sortOrder: "asc" } });
    expect(photos).toHaveLength(6);
    expect(photos[0].isMain).toBe(true);
    expect(photos.filter((p) => p.isMain)).toHaveLength(1);
    for (let i = 6; i < 10; i++) await addCarPhoto(db, car.id, ph(i));
    await expect(addCarPhoto(db, car.id, ph(11))).rejects.toMatchObject({ code: "TooManyPhotos" });
  });

  test("REQ-CAR-002: kolejność i zdjęcie główne", async () => {
    const ev = await makeEvent();
    const car = await createCar(db, ev.id, { name: "MX-5", visible: true });
    const ps = [];
    for (let i = 0; i < 3; i++) ps.push(await addCarPhoto(db, car.id, ph(i)));
    await reorderCarPhotos(db, car.id, [ps[2].id, ps[0].id, ps[1].id]);
    await setMainCarPhoto(db, car.id, ps[2].id);
    const after = await db.carPhoto.findMany({ where: { carId: car.id }, orderBy: { sortOrder: "asc" } });
    expect(after.map((p) => p.id)).toEqual([ps[2].id, ps[0].id, ps[1].id]);
    expect(after.find((p) => p.isMain)?.id).toBe(ps[2].id);
    await deleteCarPhoto(db, car.id, ps[2].id);
    expect((await db.carPhoto.findMany({ where: { carId: car.id, isMain: true } })).length).toBe(1);
  });

  test("REQ-CAR-004: usunięcie auta z głosami wymaga potwierdzenia i loguje usunięcie głosów", async () => {
    const ev = await makeEvent();
    const car = await createCar(db, ev.id, { name: "E30", visible: true });
    const cat = await db.votingCategory.create({ data: { eventId: ev.id, name: "Best" } });
    await db.vote.create({ data: { userId: (await makeUser()).id, categoryId: cat.id, carId: car.id } });
    await expect(deleteCar(db, car.id, false, { actorId: null })).rejects.toMatchObject({ code: "CarHasVotes" });
    await deleteCar(db, car.id, true, { actorId: null });
    expect(await db.vote.count()).toBe(0);
    expect((await db.auditLog.findMany()).map((a) => a.action).sort()).toEqual(["car.delete", "vote.deleteByCar"]);
  });
});
