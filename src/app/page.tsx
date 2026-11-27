import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { formatDateRange } from "@/lib/dates";
import { CalendarDays, MapPin } from "lucide-react";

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
    <div className="mx-auto max-w-3xl px-4 py-8">
      {konto === "usuniete" && (
        <Alert variant="success" className="mb-6">
          Twoje konto zostało usunięte.
        </Alert>
      )}
      <h1 className="mb-6 text-3xl font-bold">Zloty OZC</h1>
      {list.length === 0 && <p className="text-zinc-500">Brak opublikowanych wydarzeń. Zajrzyj później!</p>}
      <div className="grid gap-4">
        {list.map((e) => (
          <Link key={e.id} href={`/e/${e.slug}`}>
            <Card className="p-5 transition hover:border-primary/50 hover:shadow-md">
              <h2 className="text-xl font-semibold">{e.name}</h2>
              <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-600">
                <span className="flex items-center gap-1">
                  <CalendarDays className="h-4 w-4" /> {formatDateRange(e.startsAt, e.endsAt)}
                </span>
                {e.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-4 w-4" /> {e.location}
                  </span>
                )}
              </p>
              {e.endsAt < now && <p className="mt-2 text-xs text-zinc-500">Zakończone</p>}
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
