import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { EVENT_TZ, formatDateRange } from "@/lib/dates";
import { formatInTimeZone } from "date-fns-tz";
import { pl } from "date-fns/locale";
import { ArrowRight, CalendarDays, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

export default async function Home({ searchParams }: { searchParams: Promise<{ konto?: string }> }) {
  const { konto } = await searchParams;
  const now = new Date();
  const events = await db.event.findMany({ where: { status: "PUBLISHED" }, orderBy: { startsAt: "asc" } });
  const upcoming = events.filter((e) => e.endsAt >= now);
  const past = events.filter((e) => e.endsAt < now).reverse();
  // REQ-EVT-004: dokładnie jedno aktywne wydarzenie → przekierowanie
  if (upcoming.length === 1 && !konto) redirect(`/e/${upcoming[0].slug}`);
  const list = [...upcoming, ...past];
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
      {konto === "usuniete" && (
        <Alert variant="success" className="mb-6">
          Twoje konto zostało usunięte.
        </Alert>
      )}
      <section className="relative isolate mb-8 overflow-hidden rounded-3xl surface-ink px-6 py-12 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.6)] sm:px-10 sm:py-16 animate-fade-up">
        <div className="pointer-events-none absolute -right-20 -top-20 -z-10 h-72 w-72 rounded-full bg-orange-500/30 blur-3xl animate-glow" aria-hidden />
        <div className="checker absolute inset-x-0 bottom-0 h-1.5 text-white/10" aria-hidden />
        <p className="mb-3 text-xs font-medium uppercase tracking-[0.25em] text-orange-300">Domki · Auta · Głosowanie</p>
        <h1 className="text-5xl font-black leading-none tracking-tight sm:text-7xl">
          Zloty <span className="text-gradient">OZC</span>
        </h1>
        <p className="mt-4 max-w-md text-zinc-400">Zapisz się na domek, pokaż swoje auto i zagłosuj na najlepsze maszyny zlotu.</p>
      </section>
      {list.length === 0 && <p className="text-center text-zinc-500">Brak opublikowanych wydarzeń. Zajrzyj później!</p>}
      <div className="grid gap-4">
        {list.map((e, i) => {
          const ended = e.endsAt < now;
          return (
            <Link key={e.id} href={`/e/${e.slug}`} className="group animate-fade-up" style={{ animationDelay: `${100 + i * 60}ms` }}>
              <Card
                className={cn(
                  "relative flex items-center gap-5 overflow-hidden p-5 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-orange-500/30 group-hover:shadow-[0_20px_40px_-20px_rgb(234_88_12/0.45)] sm:p-6",
                  ended && "opacity-75",
                )}
              >
                <span
                  className={cn(
                    "absolute inset-y-0 left-0 w-1",
                    ended ? "bg-zinc-200" : "bg-gradient-to-b from-orange-500 to-amber-400",
                  )}
                  aria-hidden
                />
                <div className="hidden h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-ink text-white sm:flex">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-orange-400">
                    {formatInTimeZone(e.startsAt, EVENT_TZ, "LLL", { locale: pl })}
                  </span>
                  <span className="font-display text-2xl font-black leading-none">{formatInTimeZone(e.startsAt, EVENT_TZ, "d")}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl font-bold tracking-tight">{e.name}</h2>
                  <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-500">
                    <span className="flex items-center gap-1.5">
                      <CalendarDays className="h-4 w-4" /> {formatDateRange(e.startsAt, e.endsAt)}
                    </span>
                    {e.location && (
                      <span className="flex items-center gap-1.5">
                        <MapPin className="h-4 w-4" /> {e.location}
                      </span>
                    )}
                  </p>
                  {ended && <p className="mt-2 text-xs font-medium uppercase tracking-wider text-zinc-400">Zakończone</p>}
                </div>
                <ArrowRight className="h-5 w-5 shrink-0 text-zinc-300 transition-all group-hover:translate-x-1 group-hover:text-primary" />
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
