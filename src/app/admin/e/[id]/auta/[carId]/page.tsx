import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { uploadUrl } from "@/server/uploads";
import { Alert } from "@/components/ui/alert";
import { CarForm } from "../car-form";
import { PhotoManager } from "../photo-manager";
import { DeleteCarForm } from "./delete-car";

export const metadata = { title: "Edycja auta" };

export default async function EditCarPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; carId: string }>;
  searchParams: Promise<{ nowe?: string }>;
}) {
  const { id, carId } = await params;
  const { nowe } = await searchParams;
  const car = await db.car.findFirst({
    where: { id: carId, eventId: id },
    include: { photos: { orderBy: { sortOrder: "asc" } }, owner: true, _count: { select: { votes: true } } },
  });
  if (!car) notFound();
  return (
    <div className="space-y-8">
      <Link href={`/admin/e/${id}/auta`} className="text-sm text-primary hover:underline">
        ← Wszystkie auta
      </Link>
      {nowe && <Alert variant="success">Dodano auto. Teraz wgraj zdjęcia.</Alert>}
      <section>
        <h2 className="mb-3 text-lg font-semibold">Zdjęcia</h2>
        <PhotoManager carId={car.id} photos={car.photos.map((p) => ({ id: p.id, url: uploadUrl(p.thumbPath), isMain: p.isMain }))} />
      </section>
      <section className="max-w-2xl">
        <h2 className="mb-3 text-lg font-semibold">Dane auta</h2>
        <CarForm
          eventId={id}
          values={{
            carId: car.id,
            name: car.name,
            startNumber: car.startNumber?.toString() ?? "",
            ownerName: car.ownerName ?? "",
            ownerNick: car.owner?.nickname ?? "",
            year: car.year?.toString() ?? "",
            description: car.description ?? "",
            visible: car.visible,
          }}
        />
      </section>
      <DeleteCarForm carId={car.id} votes={car._count.votes} />
    </div>
  );
}
