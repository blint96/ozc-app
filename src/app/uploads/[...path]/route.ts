import { readFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/server/env";

/**
 * Serwowanie uploadów w dev (REQ-OPS-022). W produkcji robi to Caddy (file_server) — ten handler
 * jest zapasowy. Nazwy z hashem → cache immutable (REQ-OPS-007).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const parts = (await params).path;
  if (parts.some((p) => p === ".." || p.includes("/") || p.includes("\\") || p.startsWith("."))) {
    return new Response("Not found", { status: 404 });
  }
  const root = path.resolve(env.uploadDir);
  const abs = path.resolve(root, ...parts);
  if (!abs.startsWith(root + path.sep) || !abs.endsWith(".webp")) return new Response("Not found", { status: 404 });
  try {
    const data = await readFile(abs);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
