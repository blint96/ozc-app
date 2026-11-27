import Link from "next/link";
import { db } from "@/server/db";
import { uploadUrl } from "@/server/uploads";
import { mainPhoto } from "@/domain/cars";
import { buttonClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Plus, QrCode } from "lucide-react";
import { VisibleToggle } from "./visible-toggle";

export const metadata = { title: "Auta" };

export default async function AdminCars({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cars = await db.car.findMany({
    where: { eventId: id },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { photos: true, _count: { select: { votes: true } } },
  });
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-zinc-600">{cars.length} aut</p>
        <div className="flex gap-2">
          <Link href={`/admin/e/${id}/auta/qr`} className={buttonClass("outline")}>
            <QrCode className="h-4 w-4" /> Kody QR
          </Link>
          <Link href={`/admin/e/${id}/auta/nowe`} className={buttonClass()}>
            <Plus className="h-4 w-4" /> Dodaj auto
          </Link>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cars.map((c) => {
          const main = mainPhoto(c.photos);
          return (
            <Card key={c.id} className="flex gap-3 p-3" data-testid={`admin-car-${c.name}`}>
              <Link href={`/admin/e/${id}/auta/${c.id}`} className="h-20 w-28 shrink-0 overflow-hidden rounded bg-zinc-100">
                {main && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={uploadUrl(main.thumbPath)} alt="" className="h-full w-full object-cover" />
                )}
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/admin/e/${id}/auta/${c.id}`} className="font-medium hover:underline">
                  {c.startNumber !== null && <span className="text-zinc-500">#{c.startNumber} </span>}
                  {c.name}
                </Link>
                <div className="mt-1 flex flex-wrap gap-1">
                  {c.visible ? <Badge variant="green">widoczne</Badge> : <Badge>ukryte</Badge>}
                  <Badge>{c.photos.length} zdj.</Badge>
                  <Badge>{c._count.votes} głosów</Badge>
                </div>
                <VisibleToggle carId={c.id} visible={c.visible} />
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
