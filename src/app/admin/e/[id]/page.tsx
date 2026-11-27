import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { toLocalInput } from "@/lib/dates";
import { EventForm } from "../../event-form";
import { updateEventAction } from "../../event-actions";
import { DeleteEventForm } from "./delete-event";

export default async function AdminEventSettings({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = await db.event.findUnique({ where: { id }, include: { _count: { select: { reservations: true } } } });
  if (!e) notFound();
  return (
    <div className="max-w-3xl space-y-10">
      <EventForm
        action={updateEventAction}
        submitLabel="Zapisz zmiany"
        values={{
          id: e.id,
          name: e.name,
          slug: e.slug,
          description: e.description ?? "",
          location: e.location ?? "",
          terms: e.terms ?? "",
          startsAt: toLocalInput(e.startsAt),
          endsAt: toLocalInput(e.endsAt),
          status: e.status,
          reservationOpensAt: toLocalInput(e.reservationOpensAt),
          reservationClosesAt: toLocalInput(e.reservationClosesAt),
          cancellationDeadline: toLocalInput(e.cancellationDeadline),
          votingOpensAt: toLocalInput(e.votingOpensAt),
          votingClosesAt: toLocalInput(e.votingClosesAt),
        }}
      />
      {e.status === "DRAFT" && e._count.reservations === 0 && <DeleteEventForm id={e.id} />}
    </div>
  );
}
