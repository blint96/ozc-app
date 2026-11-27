import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import { formatDateTime } from "@/lib/dates";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { Button, buttonClass } from "@/components/ui/button";
import { Download } from "lucide-react";
import { ReservationRowActions, ManualReservationForm } from "./row-actions";
import { ReservationsLockToggle } from "./lock-toggle";
import { reservationWindowState } from "@/domain/events";
import { notFound } from "next/navigation";
import { paymentShortfall } from "@/domain/payments";
import { formatPrice } from "@/lib/utils";

export const metadata = { title: "Rezerwacje" };

type SP = { house?: string; status?: string; payment?: string; q?: string };

/** REQ-RES-007…011 */
export default async function AdminReservations({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SP>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const status = sp.status === "CANCELLED" ? "CANCELLED" : sp.status === "ALL" ? undefined : "CONFIRMED";
  const q = sp.q?.trim();
  const where: Prisma.ReservationWhereInput = {
    eventId: id,
    ...(status ? { status } : {}),
    ...(sp.house ? { houseId: sp.house } : {}),
    ...(sp.payment === "PAID" || sp.payment === "UNPAID" ? { paymentStatus: sp.payment } : {}),
    ...(q
      ? {
          OR: [
            { contactName: { contains: q, mode: "insensitive" } },
            { user: { nickname: { contains: q, mode: "insensitive" } } },
            { user: { email: { contains: q, mode: "insensitive" } } },
            { user: { lastName: { contains: q, mode: "insensitive" } } },
            { user: { firstName: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [event, houses, rows, confirmed, logs] = await Promise.all([
    db.event.findUnique({ where: { id } }),
    db.house.findMany({ where: { eventId: id }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.reservation.findMany({
      where,
      include: { house: true, user: true },
      orderBy: [{ house: { sortOrder: "asc" } }, { createdAt: "asc" }],
      take: 2000,
    }),
    db.reservation.findMany({
      where: { eventId: id, status: "CONFIRMED" },
      select: { houseId: true, paymentStatus: true, paidAmount: true, house: { select: { pricePerSlot: true } } },
    }),
    db.$queryRaw<
      { id: string; action: string; data: unknown; ip: string | null; createdAt: Date; nickname: string | null }[]
    >`
      SELECT a.id, a.action, a.data, a.ip, a."createdAt", u.nickname
      FROM "AuditLog" a
      JOIN "Reservation" r ON r.id = a."entityId" AND a.entity = 'Reservation'
      LEFT JOIN "User" u ON u.id = a."actorId"
      WHERE r."eventId" = ${id}
      ORDER BY a."createdAt" DESC LIMIT 50`,
  ]);
  if (!event) notFound();
  const ws = reservationWindowState(event, new Date());
  const totalSlots = houses.filter((h) => h.active).reduce((s, h) => s + h.capacity, 0);
  const takenBy = new Map<string, number>();
  for (const r of confirmed) takenBy.set(r.houseId, (takenBy.get(r.houseId) ?? 0) + 1);
  const paid = confirmed.filter((r) => r.paymentStatus === "PAID").length;
  const underpaid = confirmed.filter((r) => paymentShortfall(r.house.pricePerSlot, r.paidAmount) > 0).length;
  const houseOptions = houses.map((h) => ({
    id: h.id,
    name: h.name,
    free: h.capacity - (takenBy.get(h.id) ?? 0),
    active: h.active,
  }));

  return (
    <div className="space-y-5">
      <Card className="flex flex-wrap items-center gap-4 p-4" data-testid="res-lock">
        <div className="flex-1">
          <p className="font-semibold">
            Rezerwacje uczestników:{" "}
            {event.reservationsLocked ? (
              <Badge variant="red">zablokowane</Badge>
            ) : ws === "open" ? (
              <Badge variant="green">otwarte</Badge>
            ) : (
              <Badge>poza oknem zapisów</Badge>
            )}
          </p>
          <p className="text-sm text-zinc-600">
            {event.reservationsLocked
              ? "Uczestnicy nie mogą rezerwować, zmieniać domku ani anulować. Ty nadal możesz edytować rezerwacje."
              : `Okno zapisów: ${event.reservationOpensAt ? `${formatDateTime(event.reservationOpensAt)} – ${event.reservationClosesAt ? formatDateTime(event.reservationClosesAt) : "bez końca"}` : "nie ustawiono"}. Blokada zamyka zmiany natychmiast, niezależnie od okna.`}
          </p>
        </div>
        {event.status !== "ARCHIVED" && <ReservationsLockToggle eventId={id} locked={event.reservationsLocked} />}
      </Card>
      <div className="grid gap-3 sm:grid-cols-4" data-testid="res-summary">
        <Card className="p-4">
          <p className="text-xs text-zinc-500">Zajęte sloty</p>
          <p className="text-2xl font-bold">
            {confirmed.length} / {totalSlots}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-zinc-500">Wolne sloty</p>
          <p className="text-2xl font-bold">{Math.max(0, totalSlots - confirmed.length)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-zinc-500">Opłacone</p>
          <p className="text-2xl font-bold text-emerald-700">{paid}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-zinc-500">Nieopłacone</p>
          <p className="text-2xl font-bold text-amber-700">{confirmed.length - paid}</p>
          {underpaid > 0 && (
            <p className="text-xs text-red-700" data-testid="underpaid-count">
              w tym z niedopłatą: {underpaid}
            </p>
          )}
        </Card>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <form className="flex flex-wrap items-end gap-2" data-testid="res-filters">
          <Select name="house" defaultValue={sp.house ?? ""} className="w-40" aria-label="Domek">
            <option value="">Wszystkie domki</option>
            {houses.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </Select>
          <Select name="status" defaultValue={sp.status ?? "CONFIRMED"} className="w-40" aria-label="Status">
            <option value="CONFIRMED">Aktywne</option>
            <option value="CANCELLED">Anulowane</option>
            <option value="ALL">Wszystkie</option>
          </Select>
          <Select name="payment" defaultValue={sp.payment ?? ""} className="w-40" aria-label="Płatność">
            <option value="">Każda płatność</option>
            <option value="PAID">Opłacone</option>
            <option value="UNPAID">Nieopłacone</option>
          </Select>
          <Input name="q" defaultValue={q} placeholder="Nick, nazwisko, e-mail" className="w-56" aria-label="Szukaj" />
          <Button type="submit" variant="outline">
            Filtruj
          </Button>
          <Link href={`/admin/e/${id}/rezerwacje`} className={buttonClass("ghost")}>
            Wyczyść
          </Link>
        </form>
        <a
          href={`/admin/e/${id}/rezerwacje/export.csv`}
          className={buttonClass("default", "default", "ml-auto")}
          data-testid="export-csv"
        >
          <Download className="h-4 w-4" /> Eksport CSV
        </a>
      </div>

      <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
        <table className="w-full text-sm" data-testid="res-table">
          <thead className="bg-zinc-50 text-left text-zinc-600">
            <tr>
              <th className="p-2">Domek</th>
              <th className="p-2">Uczestnik</th>
              <th className="p-2">Kontakt</th>
              <th className="p-2">Status</th>
              <th className="p-2">Uwagi / notatka</th>
              <th className="p-2">Akcje</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.id}
                className="border-t border-zinc-100 align-top"
                data-testid={`res-row-${r.user?.nickname ?? r.contactName}`}
              >
                <td className="p-2 font-medium">{r.house.name}</td>
                <td className="p-2">
                  <div className="font-medium">{r.user?.nickname ?? r.contactName}</div>
                  <div className="text-xs text-zinc-500">
                    {r.user
                      ? [r.user.firstName, r.user.lastName].filter(Boolean).join(" ") || "—"
                      : "bez konta (ręczna)"}
                  </div>
                  <div className="text-xs text-zinc-400">{formatDateTime(r.createdAt)}</div>
                </td>
                <td className="p-2 text-xs">
                  {r.user?.email}
                  <div>{r.user?.phone ?? r.contactInfo}</div>
                </td>
                <td className="p-2">
                  {r.status === "CONFIRMED" ? (
                    <Badge variant="green">aktywna</Badge>
                  ) : (
                    <Badge variant="red">anulowana</Badge>
                  )}
                  <div className="mt-1">
                    {r.paymentStatus === "PAID" ? (
                      <Badge variant="green" title={r.paidAt ? formatDateTime(r.paidAt) : ""}>
                        opłacona
                      </Badge>
                    ) : (
                      <Badge variant="yellow">nieopłacona</Badge>
                    )}
                  </div>
                  {r.paidAt && <div className="mt-0.5 text-xs text-zinc-500">{formatDateTime(r.paidAt)}</div>}
                  {r.paidAmount !== null && (
                    <div className="mt-0.5 text-xs text-zinc-600">
                      wpłacono {formatPrice(r.paidAmount)}
                      {r.house.pricePerSlot !== null && <> z {formatPrice(r.house.pricePerSlot)}</>}
                    </div>
                  )}
                  {paymentShortfall(r.house.pricePerSlot, r.paidAmount) > 0 && (
                    <div className="mt-1" data-testid="underpaid">
                      <Badge variant="red">niedopłata {formatPrice(paymentShortfall(r.house.pricePerSlot, r.paidAmount))}</Badge>
                    </div>
                  )}
                </td>
                <td className="max-w-56 p-2 text-xs">
                  {r.notes && <p className="mb-1 whitespace-pre-line text-zinc-700">„{r.notes}”</p>}
                </td>
                <td className="p-2">
                  <ReservationRowActions
                    reservation={{
                      id: r.id,
                      houseId: r.houseId,
                      status: r.status,
                      paid: r.paymentStatus === "PAID",
                      paidAmountZl: r.paidAmount === null ? "" : (r.paidAmount / 100).toString().replace(".", ","),
                      adminNote: r.adminNote ?? "",
                    }}
                    houses={houseOptions}
                  />
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="p-4 text-center text-zinc-500">
                  Brak rezerwacji spełniających kryteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Card className="max-w-2xl p-4">
        <h2 className="mb-2 font-semibold">Dodaj rezerwację ręcznie (osoba bez konta)</h2>
        <p className="mb-3 text-sm text-zinc-600">
          Pomija okno zapisów; liczba slotów jest kontrolowana. Podpis będzie widoczny w domku.
        </p>
        <ManualReservationForm eventId={id} houses={houseOptions} />
      </Card>

      <Card className="p-4">
        <h2 className="mb-2 font-semibold">Historia zmian (ostatnie 50)</h2>
        <ul className="space-y-1 text-xs" data-testid="audit-log">
          {logs.map((l) => (
            <li key={l.id} className="flex flex-wrap gap-x-2">
              <span className="text-zinc-500">{formatDateTime(l.createdAt)}</span>
              <span className="font-medium">{l.nickname ?? "system"}</span>
              <span>{AUDIT_LABEL[l.action] ?? l.action}</span>
              <span className="text-zinc-500">{describe(l.data)}</span>
              {l.ip && <span className="text-zinc-400">IP {l.ip}</span>}
            </li>
          ))}
          {logs.length === 0 && <li className="text-zinc-500">Brak wpisów.</li>}
        </ul>
      </Card>
    </div>
  );
}

const AUDIT_LABEL: Record<string, string> = {
  "reservation.create": "zarezerwował(a)",
  "reservation.cancel": "anulował(a)",
  "reservation.move": "przeniósł/przeniosła",
  "reservation.paid": "oznaczył(a) jako opłaconą",
  "reservation.unpaid": "oznaczył(a) jako nieopłaconą",
  "reservation.amount": "wpisał(a) kwotę wpłaty",
  "reservation.note": "zmienił(a) notatkę",
  "reservation.createManual": "dodał(a) rezerwację ręczną",
};

function describe(data: unknown): string {
  if (!data || typeof data !== "object") return "";
  const d = data as Record<string, unknown>;
  if (d.from && d.to) return `${d.from} → ${d.to}`;
  if (d.house) return `${d.house}${d.contactName ? ` (${d.contactName})` : ""}`;
  return "";
}
