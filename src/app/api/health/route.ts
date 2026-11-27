import { db } from "@/server/db";

export const dynamic = "force-dynamic";

/** REQ-OPS-006: healthcheck z połączeniem do bazy. */
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({ ok: true, db: true });
  } catch {
    return Response.json({ ok: false, db: false }, { status: 503 });
  }
}
