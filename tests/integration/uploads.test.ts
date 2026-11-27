import { describe, expect, test } from "vitest";
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { storeCarPhoto, storeMapImage } from "@/server/uploads";

async function jpegWithGps(): Promise<Buffer> {
  return sharp({ create: { width: 3000, height: 2000, channels: 3, background: "#c2410c" } })
    .jpeg()
    .withExif({
      IFD0: { Make: "TestPhone", Model: "X1", Copyright: "tajne" },
      IFD3: { GPSLatitudeRef: "N", GPSLatitude: "52/1 13/1 0/1", GPSLongitudeRef: "E", GPSLongitude: "21/1 0/1 0/1" },
    })
    .toBuffer();
}

describe("uploady", () => {
  test("AC-CAR-002 / REQ-CAR-003: EXIF/GPS usunięte, miniatura 400 px i pełna 1920 px WebP", async () => {
    const input = await jpegWithGps();
    const inMeta = await sharp(input).metadata();
    expect(inMeta.exif).toBeDefined();
    const { full, thumb } = await storeCarPhoto(input, "test-event");
    expect(full.width).toBe(1920);
    expect(thumb.width).toBe(400);
    for (const f of [full, thumb]) {
      const buf = await readFile(path.join(process.env.UPLOAD_DIR!, f.path));
      const meta = await sharp(buf).metadata();
      expect(meta.format).toBe("webp");
      expect(meta.exif).toBeUndefined();
      expect(buf.includes(Buffer.from("TestPhone"))).toBe(false);
      expect(f.path).toMatch(/^test-event\/[0-9a-f]{32}\.webp$/);
    }
  });

  test("REQ-CAR-003: obrót wg orientacji EXIF", async () => {
    const rotated = await sharp({ create: { width: 200, height: 100, channels: 3, background: "#000" } })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const { full } = await storeCarPhoto(rotated, "test-event");
    expect(full.width).toBe(100);
    expect(full.height).toBe(200);
  });

  test("AC-CAR-003: plik .exe przemianowany na .jpg odrzucony (walidacja zawartości)", async () => {
    const exe = Buffer.concat([Buffer.from("MZ"), Buffer.alloc(1024, 0x90)]);
    await expect(storeCarPhoto(exe, "test-event")).rejects.toMatchObject({ code: "InvalidImage" });
    await expect(storeCarPhoto(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"), "test-event")).rejects.toMatchObject({
      code: "InvalidImage",
    });
  });

  test("REQ-MAP-001: mapa max 4000 px, SVG dozwolone; limit rozmiaru", async () => {
    const big = await sharp({ create: { width: 6000, height: 3000, channels: 3, background: "#fff" } }).png().toBuffer();
    const m = await storeMapImage(big, "test-event");
    expect(m.width).toBe(4000);
    const svg = await storeMapImage(
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"><rect width="800" height="400" fill="green"/></svg>'),
      "test-event",
    );
    expect(svg.width).toBeGreaterThan(0);
    const tooBig = Buffer.alloc(16 * 1024 * 1024);
    await expect(storeMapImage(tooBig, "test-event")).rejects.toMatchObject({ code: "TooLarge" });
  });
});
