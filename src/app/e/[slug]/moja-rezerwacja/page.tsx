import Link from "next/link";
import { db } from "@/server/db";
import { getVisibleEvent } from "@/server/queries";
import { requireUserPage } from "@/server/auth/current";
import { canParticipantCancel, isReservationWindowOpen } from "@/domain/events";
import { formatDateTime } from "@/lib/dates";
import { formatPrice } from "@/lib/utils";
import { paymentShortfall } from "@/domain/payments";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { buttonClass } from "@/components/ui/button";
import { CancelReservationForm } from "./cancel-form";

export const metadata = { title: "Moja rezerwacja" };

/** REQ-RES-005, REQ-RES-006 */
export default async function MyReservationPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ anulowano?: string }>;
}) {
  const { slug } = await params;
  const { anulowano } = await searchParams;
  const { event } = await getVisibleEvent(slug);
  const user = await requireUserPage(`/e/${slug}/moja-rezerwacja`);
  const r = await db.reservation.findFirst({
    where: { eventId: event.id, userId: user.id, status: "CONFIRMED" },
    include: {
      house: {
        include: {
          reservations: {
            where: { status: "CONFIRMED" },
            orderBy: { createdAt: "asc" },
            select: { id: true, contactName: true, user: { select: { nickname: true } } },
          },
        },
      },
    },
  });
  const now = new Date();
  if (!r) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="mb-4 text-2xl font-bold">Moja rezerwacja</h1>
        {anulowano && (
          <Alert variant="success" className="mb-4" data-testid="form-success">
            Rezerwacja została anulowana — miejsce jest znów wolne.
          </Alert>
        )}
        <Card className="p-6 text-center">
          <p className="text-zinc-600">Nie masz jeszcze rezerwacji na {event.name}.</p>
          <Link href={`/e/${slug}/mapa`} className={buttonClass("default", "lg", "mt-4")}>
            Wybierz domek
          </Link>
        </Card>
      </div>
    );
  }
  const canCancel = canParticipantCancel(event, now);
  const canMove = isReservationWindowOpen(event, now);
  const roommates = r.house.reservations
    .filter((x) => x.id !== r.id)
    .map((x) => x.user?.nickname ?? x.contactName ?? "Gość");
  const shortfall = paymentShortfall(r.house.pricePerSlot, r.paidAmount);
  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-8">
      <h1 className="text-2xl font-bold">Moja rezerwacja</h1>
      {shortfall > 0 && (
        <Alert variant="warning" data-testid="underpaid">
          Niedopłata: <strong>{formatPrice(shortfall)}</strong> — wpłacono {formatPrice(r.paidAmount)} z{" "}
          {formatPrice(r.house.pricePerSlot)}. Dopłać brakującą kwotę organizatorowi.
        </Alert>
      )}
      <Card className="space-y-4 p-5" data-testid="my-reservation">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold">{r.house.name}</h2>
          <Badge variant="green">potwierdzona</Badge>
          {r.paymentStatus === "PAID" ? (
            <Badge variant="green">opłacona {r.paidAt ? `(${formatDateTime(r.paidAt)})` : ""}</Badge>
          ) : (
            <Badge variant="yellow">nieopłacona</Badge>
          )}
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-zinc-500">Zarezerwowano</dt>
          <dd>{formatDateTime(r.createdAt)}</dd>
          {formatPrice(r.house.pricePerSlot) && (
            <>
              <dt className="text-zinc-500">Cena</dt>
              <dd>{formatPrice(r.house.pricePerSlot)} / os.</dd>
            </>
          )}
          {r.paidAmount !== null && (
            <>
              <dt className="text-zinc-500">Wpłacono</dt>
              <dd>{formatPrice(r.paidAmount)}</dd>
            </>
          )}
          {r.notes && (
            <>
              <dt className="text-zinc-500">Uwagi</dt>
              <dd className="whitespace-pre-line">{r.notes}</dd>
            </>
          )}
          <dt className="text-zinc-500">Zmiany i anulowanie do</dt>
          <dd>{event.reservationClosesAt ? formatDateTime(event.reservationClosesAt) : "końca zapisów"}</dd>
        </dl>
        <div>
          <h3 className="mb-1 text-sm font-semibold">Współlokatorzy</h3>
          {roommates.length ? (
            <ul className="flex flex-wrap gap-2 text-sm" data-testid="roommates">
              {roommates.map((n, i) => (
                <li key={i} className="rounded-md bg-zinc-100 px-2 py-1">
                  {n}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-zinc-500">Na razie nikogo więcej.</p>
          )}
        </div>
      </Card>
      <Card className="space-y-3 p-5">
        <h2 className="font-semibold">Zmień domek</h2>
        {canMove ? (
          <>
            <p className="text-sm text-zinc-600">
              Wybierz inny domek na mapie i kliknij „Przenieś się do tego domku”. Jeśli nowy domek będzie pełny, Twoja
              obecna rezerwacja zostanie bez zmian.
            </p>
            <Link href={`/e/${slug}/mapa`} className={buttonClass("outline")}>
              Otwórz mapę
            </Link>
          </>
        ) : event.reservationsLocked ? (
          <p className="text-sm text-zinc-600">
            Organizator zablokował zmiany w rezerwacjach. Skontaktuj się z organizatorem.
          </p>
        ) : (
          <p className="text-sm text-zinc-600">
            Zmiana domku jest możliwa tylko w trakcie zapisów. Skontaktuj się z organizatorem.
          </p>
        )}
      </Card>
      <Card className="space-y-3 p-5">
        <h2 className="font-semibold">Anuluj rezerwację</h2>
        <CancelReservationForm
          reservationId={r.id}
          disabled={!canCancel}
          locked={event.reservationsLocked}
          slug={slug}
        />
      </Card>
    </div>
  );
}
