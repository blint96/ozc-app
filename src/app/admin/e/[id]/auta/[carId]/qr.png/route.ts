import QRCode from "qrcode";
import { db } from "@/server/db";
import { getCurrentUser } from "@/server/auth/current";
import { env } from "@/server/env";

/** REQ-VOTE-009 / T6.5: kod QR prowadzący na stronę auta (głosowanie stojąc przy aucie). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; carId: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN" || user.mustChangePassword) return new Response("Forbidden", { status: 403 });
  const { id, carId } = await params;
  const car = await db.car.findFirst({ where: { id: carId, eventId: id }, include: { event: true } });
  if (!car) return new Response("Not found", { status: 404 });
  const png = await QRCode.toBuffer(`${env.appUrl}/e/${car.event.slug}/auta/${car.id}`, { width: 600, margin: 2, errorCorrectionLevel: "M" });
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=86400" },
  });
}
