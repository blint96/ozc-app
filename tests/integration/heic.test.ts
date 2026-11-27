import { describe, expect, test } from "vitest";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { storeCarPhoto } from "@/server/uploads";

describe("HEIC", () => {
  test("REQ-CAR-002 / T4.2: zdjęcie HEIC (HEVC) z telefonu konwertowane do WebP", async () => {
    const heic = await readFile(path.join(__dirname, "../fixtures/sample.heic"));
    const { full, thumb } = await storeCarPhoto(heic, "test-heic");
    expect(full.width).toBeGreaterThan(400);
    expect(thumb.width).toBeLessThanOrEqual(400);
    const meta = await sharp(await readFile(path.join(process.env.UPLOAD_DIR!, full.path))).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();
  }, 60_000);
});
