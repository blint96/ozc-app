import { createHash } from "node:crypto";
import { mkdir, writeFile, access } from "node:fs/promises";
import path from "node:path";
import sharp, { type OutputInfo } from "sharp";
import { fileTypeFromBuffer } from "file-type";
import { DomainError } from "@/domain/errors";
import { env } from "./env";

/**
 * Pipeline uploadu obrazów (T2.1, REQ-MAP-001, REQ-CAR-003, D3):
 * walidacja zawartości (magic bytes, nie rozszerzenie) → sharp (rotate wg EXIF, usunięcie metadanych,
 * resize, WebP) → zapis jako {scope}/{sha256}.webp (nazwa z hashem → cache immutable).
 */
const MAX_PIXELS = 100_000_000;
const RASTER_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/avif", "image/gif"]);

export interface StoredImage {
  path: string; // względna ścieżka w UPLOAD_DIR, np. "evt123/abcd….webp"
  width: number;
  height: number;
}

function looksLikeSvg(buf: Buffer): boolean {
  const head = buf.subarray(0, 2048).toString("utf8").trimStart();
  return (head.startsWith("<svg") || head.startsWith("<?xml")) && head.includes("<svg");
}

/** Zwraca bufor, który sharp potrafi odczytać; HEIC (HEVC) dekodowany przez heic-convert. */
async function decodeInput(buf: Buffer, allowSvg: boolean): Promise<Buffer> {
  const ft = await fileTypeFromBuffer(buf);
  if (!ft) {
    if (allowSvg && looksLikeSvg(buf)) return buf;
    throw new DomainError("InvalidImage");
  }
  if (!RASTER_MIME.has(ft.mime)) throw new DomainError("InvalidImage");
  if (ft.mime === "image/heic" || ft.mime === "image/heif") {
    // limit pikseli PRZED dekodowaniem (heic-convert nie ma własnego limitu pamięci)
    const meta = await sharp(buf).metadata().catch(() => null);
    if (!meta?.width || !meta.height || meta.width * meta.height > MAX_PIXELS) throw new DomainError("InvalidImage");
    // Prekompilowany libvips w sharp nie dekoduje HEVC — fallback na heic-convert (WASM).
    try {
      await sharp(buf).metadata().then((m) => {
        if (!m.width) throw new Error("no size");
      });
      await sharp(buf).raw().toBuffer();
      return buf;
    } catch {
      const { default: convert } = await import("heic-convert");
      const out = await convert({ buffer: buf, format: "JPEG", quality: 0.92 });
      return Buffer.from(out);
    }
  }
  return buf;
}

export function assertSize(buf: Buffer, maxMb = env.maxUploadMb) {
  if (buf.byteLength > maxMb * 1024 * 1024) throw new DomainError("TooLarge", { maxMb });
}

async function writeIfMissing(rel: string, data: Buffer) {
  const abs = path.join(env.uploadDir, rel);
  try {
    await access(abs);
    return;
  } catch {
    // brak pliku — zapisujemy
  }
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, data);
}

export async function storeImage(
  input: Buffer,
  opts: { scope: string; maxDim: number; allowSvg?: boolean; quality?: number; suffix?: string },
): Promise<StoredImage> {
  assertSize(input);
  const decoded = await decodeInput(input, !!opts.allowSvg);
  let out: { data: Buffer; info: OutputInfo };
  try {
    out = await sharp(decoded, { limitInputPixels: MAX_PIXELS, density: opts.allowSvg ? 150 : undefined })
      .rotate() // orientacja wg EXIF, potem metadane są odrzucane (sharp domyślnie ich nie kopiuje)
      .resize({ width: opts.maxDim, height: opts.maxDim, fit: "inside", withoutEnlargement: true })
      .webp({ quality: opts.quality ?? 82 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new DomainError("InvalidImage");
  }
  const hash = createHash("sha256").update(out.data).digest("hex").slice(0, 32);
  const rel = `${safeScope(opts.scope)}/${hash}${opts.suffix ?? ""}.webp`;
  await writeIfMissing(rel, out.data);
  return { path: rel, width: out.info.width, height: out.info.height };
}

function safeScope(s: string) {
  return s.replace(/[^a-zA-Z0-9_-]/g, "");
}

/** REQ-MAP-001: mapa — WebP ≤ 4000 px; dozwolone też SVG (rasteryzowany). */
export function storeMapImage(buf: Buffer, eventId: string) {
  return storeImage(buf, { scope: eventId, maxDim: 4000, allowSvg: true, quality: 85 });
}

/** REQ-CAR-003: miniatura 400 px + pełna 1920 px. */
export async function storeCarPhoto(buf: Buffer, eventId: string) {
  const full = await storeImage(buf, { scope: eventId, maxDim: 1920 });
  const thumb = await storeImage(buf, { scope: eventId, maxDim: 400, quality: 75 });
  return { full, thumb };
}

export function storeHousePhoto(buf: Buffer, eventId: string) {
  return storeImage(buf, { scope: eventId, maxDim: 1600 });
}

export function uploadUrl(rel: string | null | undefined): string {
  return rel ? `/uploads/${rel}` : "";
}

export async function fileToBuffer(f: File): Promise<Buffer> {
  return Buffer.from(await f.arrayBuffer());
}
