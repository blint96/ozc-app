import { EventForm } from "../../event-form";
import { createEventAction } from "../../event-actions";

export const metadata = { title: "Nowe wydarzenie" };

export default function NewEventPage() {
  const y = new Date().getFullYear() + 1;
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-2xl font-bold">Nowe wydarzenie</h1>
      <EventForm
        action={createEventAction}
        submitLabel="Utwórz wydarzenie"
        values={{
          name: `OZC ${y}`,
          slug: `ozc-${y}`,
          description: "",
          location: "",
          terms: "",
          startsAt: "",
          endsAt: "",
          status: "DRAFT",
          reservationOpensAt: "",
          reservationClosesAt: "",
          votingOpensAt: "",
          votingClosesAt: "",
          carSubmissionsEnabled: false,
        }}
      />
    </div>
  );
}
