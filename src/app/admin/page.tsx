import Link from "next/link";
import { db } from "@/server/db";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EventStatusBadge } from "@/components/event-status-badge";
import { formatDateRange } from "@/lib/dates";
import { Plus } from "lucide-react";
import { DuplicateEventButton } from "./duplicate-event";

export const metadata = { title: "Panel admina" };

export default async function AdminHome() {
  const events = await db.event.findMany({
    orderBy: { startsAt: "desc" },
    include: { _count: { select: { houses: true, cars: true, categories: true } } },
  });
  const counts = await db.reservation.groupBy({ by: ["eventId"], where: { status: "CONFIRMED" }, _count: true });
  const resBy = new Map(counts.map((c) => [c.eventId, c._count]));
  // REQ-CAR-011: licznik zgłoszeń aut do akceptacji
  const pending = await db.car.groupBy({ by: ["eventId"], where: { approval: "PENDING" }, _count: true });
  const pendingBy = new Map(pending.map((c) => [c.eventId, c._count]));
  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Wydarzenia</h1>
        <Link href="/admin/e/nowe" className={buttonClass()}>
          <Plus className="h-4 w-4" /> Nowe wydarzenie
        </Link>
      </div>
      {events.length === 0 && <p className="text-zinc-500">Brak wydarzeń. Utwórz pierwsze.</p>}
      <div className="grid gap-3">
        {events.map((e) => (
          <Card key={e.id} className="flex flex-wrap items-center gap-4 p-4" data-testid={`admin-event-${e.slug}`}>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Link href={`/admin/e/${e.id}`} className="font-semibold hover:underline">
                  {e.name}
                </Link>
                <EventStatusBadge status={e.status} />
                {(pendingBy.get(e.id) ?? 0) > 0 && (
                  <Link href={`/admin/e/${e.id}/auta?filtr=do-akceptacji`} data-testid={`pending-cars-${e.slug}`}>
                    <Badge variant="yellow">{pendingBy.get(e.id)} aut do akceptacji</Badge>
                  </Link>
                )}
              </div>
              <p className="text-sm text-zinc-500">
                {formatDateRange(e.startsAt, e.endsAt)} · /e/{e.slug} · {e._count.houses} domków · {resBy.get(e.id) ?? 0} rezerwacji ·{" "}
                {e._count.cars} aut · {e._count.categories} kategorii
              </p>
            </div>
            <div className="flex gap-2">
              <Link href={`/admin/e/${e.id}`} className={buttonClass("outline", "sm")}>
                Zarządzaj
              </Link>
              <DuplicateEventButton sourceId={e.id} sourceName={e.name} />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
