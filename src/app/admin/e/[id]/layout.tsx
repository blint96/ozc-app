import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { EventStatusBadge } from "@/components/event-status-badge";
import { AdminEventTabs } from "./tabs";
import { ExternalLink } from "lucide-react";

export default async function AdminEventLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const event = await db.event.findUnique({ where: { id } });
  if (!event) notFound();
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3 print:hidden">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{event.name}</h1>
        <EventStatusBadge status={event.status} />
        <Link href={`/e/${event.slug}`} className="ml-auto flex items-center gap-1 text-sm text-primary hover:underline">
          Podgląd strony <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>
      <div className="print:hidden">
        <AdminEventTabs id={event.id} />
      </div>
      <div className="mt-6">{children}</div>
    </div>
  );
}
