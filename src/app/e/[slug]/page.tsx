import Link from "next/link";
import type { Metadata } from "next";
import { getVisibleEvent } from "@/server/queries";
import { db } from "@/server/db";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { renderMarkdown } from "@/lib/markdown";
import { formatDateRange, formatDateTime } from "@/lib/dates";
import { reservationWindowState, isVotingOpen } from "@/domain/events";
import { BedDouble, CalendarDays, CarFront, MapPin, Trophy, Vote } from "lucide-react";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { event } = await getVisibleEvent(slug);
  return { title: event.name };
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { event, user } = await getVisibleEvent(slug);
  const now = new Date();
  const ws = reservationWindowState(event, now);
  const [capacity, taken, myRes] = await Promise.all([
    db.house.aggregate({ where: { eventId: event.id, active: true }, _sum: { capacity: true } }),
    db.reservation.count({ where: { eventId: event.id, status: "CONFIRMED", house: { active: true } } }),
    user
      ? db.reservation.findFirst({ where: { eventId: event.id, userId: user.id, status: "CONFIRMED" }, include: { house: true } })
      : null,
  ]);
  const total = capacity._sum.capacity ?? 0;
  const voting = isVotingOpen(event, now);
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <header>
        <h1 className="text-3xl font-bold">{event.name}</h1>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-zinc-600">
          <span className="flex items-center gap-1">
            <CalendarDays className="h-4 w-4" /> {formatDateRange(event.startsAt, event.endsAt)}
          </span>
          {event.location && (
            <span className="flex items-center gap-1">
              <MapPin className="h-4 w-4" /> {event.location}
            </span>
          )}
        </p>
      </header>

      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-4">
          <BedDouble className="h-8 w-8 text-primary" />
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold">Zapisy na domki</h2>
            <p className="text-sm text-zinc-600" data-testid="reservation-window">
              {ws === "open" && (
                <>
                  Zapisy otwarte{event.reservationClosesAt && <> do {formatDateTime(event.reservationClosesAt)}</>}. Wolne miejsca:{" "}
                  <strong>{Math.max(0, total - taken)}</strong> z {total}.
                </>
              )}
              {ws === "before" && <>Zapisy od {formatDateTime(event.reservationOpensAt)}.</>}
              {ws === "after" && <>Zapisy zakończone.</>}
              {ws === "not-configured" && <>Termin zapisów zostanie ogłoszony wkrótce.</>}
              {ws === "not-published" && <>Zapisy niedostępne.</>}
            </p>
            {myRes && (
              <p className="mt-1 text-sm">
                Twoja rezerwacja: <strong>{myRes.house.name}</strong>
              </p>
            )}
          </div>
          <div className="flex gap-2">
            {myRes && (
              <Link href={`/e/${event.slug}/moja-rezerwacja`} className={buttonClass("outline")}>
                Moja rezerwacja
              </Link>
            )}
            <Link href={`/e/${event.slug}/mapa`} className={buttonClass("default", "lg")}>
              Wybierz domek
            </Link>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link href={`/e/${event.slug}/auta`}>
          <Card className="flex h-full items-center gap-3 p-4 hover:border-primary/50">
            <CarFront className="h-6 w-6 text-primary" /> <span className="font-medium">Galeria aut</span>
          </Card>
        </Link>
        <Link href={`/e/${event.slug}/glosowanie`}>
          <Card className="flex h-full items-center gap-3 p-4 hover:border-primary/50">
            <Vote className="h-6 w-6 text-primary" />
            <span className="font-medium">Głosowanie</span>
            <span className="ml-auto text-xs text-zinc-500">{voting ? "otwarte" : "zamknięte"}</span>
          </Card>
        </Link>
        <Link href={`/e/${event.slug}/wyniki`}>
          <Card className="flex h-full items-center gap-3 p-4 hover:border-primary/50">
            <Trophy className="h-6 w-6 text-primary" /> <span className="font-medium">Wyniki</span>
          </Card>
        </Link>
      </div>

      {event.description && (
        <Card className="p-5">
          <div className="prose-simple" dangerouslySetInnerHTML={{ __html: renderMarkdown(event.description) }} />
        </Card>
      )}

      <Card className="p-5 text-sm">
        <h2 className="mb-2 font-semibold">Ważne terminy</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="text-zinc-500">Otwarcie zapisów</dt>
          <dd>{formatDateTime(event.reservationOpensAt)}</dd>
          <dt className="text-zinc-500">Zamknięcie zapisów</dt>
          <dd>{formatDateTime(event.reservationClosesAt)}</dd>
          <dt className="text-zinc-500">Termin anulowania</dt>
          <dd>{formatDateTime(event.cancellationDeadline)}</dd>
          <dt className="text-zinc-500">Głosowanie</dt>
          <dd>
            {event.votingOpensAt ? `${formatDateTime(event.votingOpensAt)} – ${formatDateTime(event.votingClosesAt)}` : "ogłosimy na zlocie"}
          </dd>
        </dl>
      </Card>
    </div>
  );
}
