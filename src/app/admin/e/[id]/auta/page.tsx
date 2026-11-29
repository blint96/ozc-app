import Link from "next/link";
import { db } from "@/server/db";
import { uploadUrl } from "@/server/uploads";
import { mainPhoto } from "@/domain/cars";
import { buttonClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Plus, QrCode } from "lucide-react";
import { VisibleToggle } from "./visible-toggle";
import { CarApprovalBadge } from "@/components/cars/CarApprovalBadge";
import { cn } from "@/lib/utils";

export const metadata = { title: "Auta" };

/** REQ-CAR-001…007, REQ-CAR-011: lista aut z zakładką „Do akceptacji”. */
export default async function AdminCars({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ filtr?: string }>;
}) {
  const { id } = await params;
  const pendingOnly = (await searchParams).filtr === "do-akceptacji";
  const [cars, total, pendingCount] = await Promise.all([
    db.car.findMany({
      where: { eventId: id, ...(pendingOnly ? { approval: "PENDING" as const } : {}) },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: { photos: true, submittedBy: { select: { nickname: true } }, _count: { select: { votes: true } } },
    }),
    db.car.count({ where: { eventId: id } }),
    db.car.count({ where: { eventId: id, approval: "PENDING" } }),
  ]);
  const tab = (active: boolean) =>
    cn("rounded-full px-3 py-1 text-sm font-medium", active ? "bg-ink text-white" : "text-zinc-600 hover:bg-zinc-900/5");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav className="flex gap-1" aria-label="Filtr aut">
          <Link href={`/admin/e/${id}/auta`} className={tab(!pendingOnly)} aria-current={!pendingOnly ? "page" : undefined}>
            Wszystkie ({total})
          </Link>
          <Link
            href={`/admin/e/${id}/auta?filtr=do-akceptacji`}
            className={tab(pendingOnly)}
            aria-current={pendingOnly ? "page" : undefined}
            data-testid="tab-pending"
          >
            Do akceptacji ({pendingCount})
          </Link>
        </nav>
        <div className="flex gap-2">
          <Link href={`/admin/e/${id}/auta/qr`} className={buttonClass("outline")}>
            <QrCode className="h-4 w-4" /> Kody QR
          </Link>
          <Link href={`/admin/e/${id}/auta/nowe`} className={buttonClass()}>
            <Plus className="h-4 w-4" /> Dodaj auto
          </Link>
        </div>
      </div>
      {cars.length === 0 && <p className="text-sm text-zinc-500">{pendingOnly ? "Brak zgłoszeń do akceptacji." : "Brak aut."}</p>}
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
                {c.submittedById && <p className="text-xs text-zinc-500">zgłosił(a): {c.submittedBy?.nickname ?? "konto usunięte"}</p>}
                <div className="mt-1 flex flex-wrap gap-1">
                  {c.approval !== "APPROVED" && <CarApprovalBadge approval={c.approval} />}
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
