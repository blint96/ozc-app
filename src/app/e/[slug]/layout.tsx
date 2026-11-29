import { db } from "@/server/db";
import { getVisibleEvent } from "@/server/queries";
import { Alert } from "@/components/ui/alert";
import { EventNav } from "./event-nav";

export default async function EventLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { event, user } = await getVisibleEvent(slug);
  // REQ-CAR-008, REQ-CAR-010: „Moje auto” gdy zgłoszenia włączone albo uczestnik ma już zgłoszone auto
  const showMyCar =
    event.carSubmissionsEnabled ||
    (!!user && (await db.car.count({ where: { eventId: event.id, submittedById: user.id } })) > 0);
  return (
    <div>
      {event.status === "DRAFT" && (
        <Alert variant="warning" className="rounded-none border-x-0 text-center" data-testid="draft-banner">
          Szkic — to wydarzenie widzą tylko administratorzy.
        </Alert>
      )}
      {event.status === "ARCHIVED" && (
        <Alert variant="info" className="rounded-none border-x-0 text-center">
          Wydarzenie zarchiwizowane — tylko do odczytu.
        </Alert>
      )}
      <EventNav slug={event.slug} name={event.name} showMyCar={showMyCar} />
      {children}
    </div>
  );
}
