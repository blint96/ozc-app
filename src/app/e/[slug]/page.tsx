import Link from "next/link";
import type { Metadata } from "next";
import { getVisibleEvent } from "@/server/queries";
import { db } from "@/server/db";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { renderMarkdown } from "@/lib/markdown";
import { formatDateRange, formatDateTime } from "@/lib/dates";
import { reservationWindowState, isVotingOpen } from "@/domain/events";
import { ArrowRight, BedDouble, CalendarDays, CarFront, Clock, MapPin, Trophy, Vote } from "lucide-react";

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
  const free = Math.max(0, total - taken);
  const fill = total > 0 ? Math.min(100, Math.round((taken / total) * 100)) : 0;
  const voting = isVotingOpen(event, now);
  const tiles = [
    { href: `/e/${event.slug}/auta`, icon: CarFront, label: "Galeria aut", hint: "Zobacz, co przyjedzie" },
    { href: `/e/${event.slug}/glosowanie`, icon: Vote, label: "Głosowanie", hint: voting ? "otwarte" : "zamknięte", live: voting },
    { href: `/e/${event.slug}/wyniki`, icon: Trophy, label: "Wyniki", hint: "Podium kategorii" },
  ];
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:py-10">
      <section className="relative isolate overflow-hidden rounded-3xl surface-ink p-6 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.6)] sm:p-10 animate-fade-up">
        <div
          className="pointer-events-none absolute -right-24 -top-24 -z-10 h-72 w-72 rounded-full bg-orange-500/30 blur-3xl animate-glow"
          aria-hidden
        />
        <div className="checker absolute inset-x-0 bottom-0 h-1.5 text-white/10" aria-hidden />
        <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium uppercase tracking-[0.2em] text-orange-300">
          <span className="h-1.5 w-1.5 rounded-full bg-orange-400 shadow-[0_0_8px_2px_rgb(251_146_60/0.8)]" />
          Zlot motoryzacyjny
        </p>
        <h1 className="max-w-3xl text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">{event.name}</h1>
        <p className="mt-5 flex flex-wrap gap-2 text-sm text-zinc-300">
          <span className="flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1.5 ring-1 ring-white/10">
            <CalendarDays className="h-4 w-4 text-orange-400" /> {formatDateRange(event.startsAt, event.endsAt)}
          </span>
          {event.location && (
            <span className="flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1.5 ring-1 ring-white/10">
              <MapPin className="h-4 w-4 text-orange-400" /> {event.location}
            </span>
          )}
        </p>

        <div className="mt-8 grid gap-6 rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur sm:grid-cols-[1fr_auto] sm:items-end">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.15em] text-zinc-400">
              <BedDouble className="h-4 w-4 text-orange-400" /> Zapisy na domki
            </h2>
            {ws === "open" && total > 0 && (
              <div className="mt-3">
                <p className="font-display text-5xl font-black tabular-nums tracking-tight">
                  <span className="text-gradient">{free}</span>
                  <span className="ml-2 text-lg font-semibold text-zinc-400">/ {total} wolnych miejsc</span>
                </p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10" aria-hidden>
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 shadow-[0_0_12px_rgb(249_115_22/0.8)]"
                    style={{ width: `${fill}%` }}
                  />
                </div>
              </div>
            )}
            <p className="mt-3 text-sm text-zinc-300" data-testid="reservation-window">
              {ws === "open" && (
                <>
                  Zapisy otwarte{event.reservationClosesAt && <> do {formatDateTime(event.reservationClosesAt)}</>}. Wolne miejsca:{" "}
                  <strong className="text-white">{free}</strong> z {total}.
                </>
              )}
              {ws === "before" && <>Zapisy od {formatDateTime(event.reservationOpensAt)}.</>}
              {ws === "after" && <>Zapisy zakończone.</>}
              {ws === "not-configured" && <>Termin zapisów zostanie ogłoszony wkrótce.</>}
              {ws === "not-published" && <>Zapisy niedostępne.</>}
            </p>
            {myRes && (
              <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-sm text-emerald-300 ring-1 ring-emerald-400/20">
                Twoja rezerwacja: <strong className="text-white">{myRes.house.name}</strong>
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {myRes && (
              <Link
                href={`/e/${event.slug}/moja-rezerwacja`}
                className={buttonClass("outline", "lg", "border-white/15 bg-white/5 text-white hover:bg-white/10 hover:border-white/25")}
              >
                Moja rezerwacja
              </Link>
            )}
            <Link href={`/e/${event.slug}/mapa`} className={buttonClass("default", "lg", "group")}>
              Wybierz domek
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        {tiles.map(({ href, icon: Icon, label, hint, live }, i) => (
          <Link
            key={href}
            href={href}
            className="group animate-fade-up"
            style={{ animationDelay: `${120 + i * 70}ms` }}
          >
            <Card className="relative flex h-full items-center gap-4 overflow-hidden p-5 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-orange-500/30 group-hover:shadow-[0_20px_40px_-20px_rgb(234_88_12/0.45)]">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-orange-50 to-amber-50 text-primary ring-1 ring-orange-500/15 transition-colors group-hover:from-orange-500 group-hover:to-amber-500 group-hover:text-white">
                <Icon className="h-6 w-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display font-bold tracking-tight">{label}</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500">
                  {live !== undefined && (
                    <span className={live ? "h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgb(16_185_129)]" : "h-1.5 w-1.5 rounded-full bg-zinc-300"} />
                  )}
                  {hint}
                </span>
              </span>
              <ArrowRight className="h-4 w-4 text-zinc-300 transition-all group-hover:translate-x-0.5 group-hover:text-primary" />
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-[1fr_20rem]">
        {event.description ? (
          <Card className="p-6 sm:p-8">
            <div className="prose-simple" dangerouslySetInnerHTML={{ __html: renderMarkdown(event.description) }} />
          </Card>
        ) : (
          <div className="hidden md:block" />
        )}

        <Card className="h-fit p-6 text-sm">
          <h2 className="mb-4 flex items-center gap-2 font-bold">
            <Clock className="h-4 w-4 text-primary" /> Ważne terminy
          </h2>
          <dl className="relative space-y-4 border-l border-dashed border-zinc-200 pl-5">
            {(
              [
                ["Otwarcie zapisów", formatDateTime(event.reservationOpensAt)],
                ["Zamknięcie zapisów", formatDateTime(event.reservationClosesAt)],
                ["Termin anulowania", formatDateTime(event.cancellationDeadline)],
                [
                  "Głosowanie",
                  event.votingOpensAt
                    ? `${formatDateTime(event.votingOpensAt)} – ${formatDateTime(event.votingClosesAt)}`
                    : "ogłosimy na zlocie",
                ],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="relative">
                <span className="absolute -left-[1.6rem] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-orange-500 ring-1 ring-orange-500/30" />
                <dt className="text-xs font-medium uppercase tracking-wider text-zinc-400">{label}</dt>
                <dd className="mt-0.5 font-medium text-zinc-800">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </div>
  );
}
