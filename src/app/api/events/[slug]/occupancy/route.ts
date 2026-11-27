import { db } from "@/server/db";
import { getCurrentUser } from "@/server/auth/current";
import { canViewEvent } from "@/domain/policies";
import { getOccupancy } from "@/domain/map";

export const dynamic = "force-dynamic";

/** REQ-MAP-025: obłożenie domków (polling). Gość: bez nicków, cache 5 s. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await db.event.findUnique({ where: { slug }, select: { id: true, status: true } });
  const user = await getCurrentUser();
  if (!event || !canViewEvent(user, event)) return Response.json({ error: "not found" }, { status: 404 });
  const viewerId = user && !user.mustChangePassword ? user.id : null;
  const data = await getOccupancy(db, event.id, viewerId);
  return Response.json(data, {
    headers: {
      "Cache-Control": viewerId ? "private, no-store" : "public, max-age=5, stale-while-revalidate=10",
      Vary: "Cookie",
    },
  });
}
