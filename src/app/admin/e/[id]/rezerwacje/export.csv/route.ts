import { db } from "@/server/db";
import { getCurrentUser } from "@/server/auth/current";
import { toCsv } from "@/lib/csv";
import { formatDateTime } from "@/lib/dates";
import { paymentShortfall } from "@/domain/payments";

const zl = (grosze: number | null) => (grosze === null ? "" : (grosze / 100).toFixed(2).replace(".", ","));

export const dynamic = "force-dynamic";

/** REQ-RES-009 / AC-RES-007: eksport CSV (UTF-8 z BOM), tylko admin (403). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.mustChangePassword || user.role !== "ADMIN") return new Response("Forbidden", { status: 403 });
  const { id } = await params;
  const event = await db.event.findUnique({ where: { id } });
  if (!event) return new Response("Not found", { status: 404 });
  const rows = await db.reservation.findMany({
    where: { eventId: id, status: "CONFIRMED" },
    include: { house: true, user: true },
    orderBy: [{ house: { sortOrder: "asc" } }, { house: { name: "asc" } }, { createdAt: "asc" }],
  });
  const csv = toCsv(
    ["Domek", "Nick", "Imię", "Nazwisko", "E-mail", "Telefon", "Płatność", "Data wpłaty", "Cena (zł)", "Wpłacono (zł)", "Niedopłata (zł)", "Uwagi", "Notatka admina", "Zarezerwowano"],
    rows.map((r) => [
      r.house.name,
      r.user?.nickname ?? r.contactName ?? "",
      r.user?.firstName ?? "",
      r.user?.lastName ?? "",
      r.user?.email ?? "",
      r.user?.phone ?? r.contactInfo ?? "",
      r.paymentStatus === "PAID" ? "opłacone" : "nieopłacone",
      r.paidAt ? formatDateTime(r.paidAt) : "",
      zl(r.house.pricePerSlot),
      zl(r.paidAmount),
      paymentShortfall(r.house.pricePerSlot, r.paidAmount) > 0 ? zl(paymentShortfall(r.house.pricePerSlot, r.paidAmount)) : "",
      r.notes ?? "",
      r.adminNote ?? "",
      formatDateTime(r.createdAt),
    ]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rezerwacje-${event.slug}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
