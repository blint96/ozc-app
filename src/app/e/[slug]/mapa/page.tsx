import { Suspense } from "react";
import { db } from "@/server/db";
import { getVisibleEvent } from "@/server/queries";
import { getOccupancy } from "@/domain/map";
import { reservationWindowState } from "@/domain/events";
import { formatDateTime } from "@/lib/dates";
import { uploadUrl } from "@/server/uploads";
import { MapView } from "@/components/map/MapView";
import type { Pt } from "@/components/map/types";

export const metadata = { title: "Domki" };

export default async function MapPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { event, user } = await getVisibleEvent(slug);
  const viewer = user && !user.mustChangePassword ? user : null;
  const [map, houses, occupancy, mine] = await Promise.all([
    db.siteMap.findUnique({ where: { eventId: event.id }, include: { pois: true } }),
    db.house.findMany({
      where: { eventId: event.id },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { photos: { orderBy: { sortOrder: "asc" } } },
    }),
    getOccupancy(db, event.id, viewer?.id ?? null),
    viewer
      ? db.reservation.findFirst({
          where: { eventId: event.id, userId: viewer.id, status: "CONFIRMED" },
          include: { house: true },
        })
      : null,
  ]);
  const ws = reservationWindowState(event, new Date());
  const windowMessage =
    ws === "before"
      ? `Zapisy od ${formatDateTime(event.reservationOpensAt)}`
      : ws === "after"
        ? "Zapisy zakończone."
        : ws === "locked"
          ? "Rezerwacje są zablokowane przez organizatora."
          : ws === "open"
            ? null
            : ws === "not-configured"
              ? "Termin zapisów zostanie ogłoszony wkrótce."
              : "Zapisy niedostępne.";
  return (
    <Suspense>
      <MapView
        slug={event.slug}
        image={map ? { url: uploadUrl(map.imagePath), width: map.width, height: map.height } : null}
        houses={houses.map((h) => ({
          id: h.id,
          name: h.name,
          shape: h.shape as Pt[],
          capacity: h.capacity,
          minOccupancy: h.minOccupancy,
          active: h.active,
          description: h.description,
          pricePerSlot: h.pricePerSlot,
          photos: h.photos.map((p) => uploadUrl(p.path)),
        }))}
        pois={(map?.pois ?? []).map((p) => ({ id: p.id, label: p.label, icon: p.icon, shape: p.shape as Pt[] }))}
        initialOccupancy={occupancy}
        reservation={{
          eventId: event.id,
          slug: event.slug,
          loggedIn: !!viewer,
          windowOpen: ws === "open",
          windowMessage,
          terms: event.terms,
          myReservation: mine ? { id: mine.id, houseId: mine.houseId, houseName: mine.house.name } : null,
        }}
      />
    </Suspense>
  );
}
