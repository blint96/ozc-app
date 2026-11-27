import { getVisibleEvent } from "@/server/queries";
import { Alert } from "@/components/ui/alert";
import { EventNav } from "./event-nav";

export default async function EventLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { event } = await getVisibleEvent(slug);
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
      <EventNav slug={event.slug} name={event.name} />
      {children}
    </div>
  );
}
