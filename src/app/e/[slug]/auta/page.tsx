import { db } from "@/server/db";
import { getVisibleEvent } from "@/server/queries";
import { uploadUrl } from "@/server/uploads";
import { mainPhoto } from "@/domain/cars";
import { CarGrid } from "@/components/cars/CarGrid";

export const metadata = { title: "Auta" };

/** REQ-CAR-006, AC-CAR-004: tylko auta widoczne. */
export default async function CarsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { event } = await getVisibleEvent(slug);
  const cars = await db.car.findMany({
    where: { eventId: event.id, visible: true },
    orderBy: [{ sortOrder: "asc" }, { startNumber: "asc" }, { name: "asc" }],
    include: { photos: true },
  });
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-bold">Auta na zlocie</h1>
      {cars.length === 0 ? (
        <p className="text-zinc-500">Galeria aut pojawi się wkrótce.</p>
      ) : (
        <CarGrid
          slug={slug}
          cars={cars.map((c) => {
            const m = mainPhoto(c.photos);
            return { id: c.id, name: c.name, startNumber: c.startNumber, year: c.year, ownerName: c.ownerName, thumb: m ? uploadUrl(m.thumbPath) : null };
          })}
        />
      )}
    </div>
  );
}
