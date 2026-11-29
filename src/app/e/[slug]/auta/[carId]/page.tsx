import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/server/db";
import { publicCarWhere } from "@/domain/cars";
import { getVisibleEvent } from "@/server/queries";
import { uploadUrl } from "@/server/uploads";
import { isVotingOpen } from "@/domain/events";
import { getMyVotes } from "@/domain/voting";
import { Gallery } from "@/components/cars/Gallery";
import { QuickVote } from "@/components/voting/QuickVote";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";

async function load(slug: string, carId: string) {
  const { event, user } = await getVisibleEvent(slug);
  const car = await db.car.findFirst({
    where: { id: carId, eventId: event.id, ...publicCarWhere },
    include: { photos: { orderBy: { sortOrder: "asc" } } },
  });
  if (!car) notFound();
  return { event, user, car };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string; carId: string }> }): Promise<Metadata> {
  const { slug, carId } = await params;
  const { car } = await load(slug, carId);
  return { title: car.name };
}

/** REQ-CAR-006, REQ-VOTE-009 */
export default async function CarPage({ params }: { params: Promise<{ slug: string; carId: string }> }) {
  const { slug, carId } = await params;
  const { event, user, car } = await load(slug, carId);
  const open = isVotingOpen(event, new Date());
  const viewer = user && !user.mustChangePassword ? user : null;
  const [categories, myVotes] = await Promise.all([
    db.votingCategory.findMany({ where: { eventId: event.id }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    viewer ? getMyVotes(db, event.id, viewer.id) : Promise.resolve({} as Record<string, string>),
  ]);
  const photos = [...car.photos].sort((a, b) => Number(b.isMain) - Number(a.isMain) || a.sortOrder - b.sortOrder);
  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <Link href={`/e/${slug}/auta`} className="text-sm text-primary hover:underline">
        ← Wszystkie auta
      </Link>
      <div className="mt-3 grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Gallery
          name={car.name}
          photos={photos.map((p) => ({ thumb: uploadUrl(p.thumbPath), full: uploadUrl(p.fullPath), width: p.width, height: p.height }))}
        />
        <div className="space-y-4">
          <div>
            <h1 className="text-2xl font-bold">
              {car.startNumber !== null && <span className="text-zinc-400">#{car.startNumber} </span>}
              {car.name}
            </h1>
            <p className="text-zinc-600">{[car.year, car.ownerName].filter(Boolean).join(" · ")}</p>
          </div>
          {car.description && <p className="whitespace-pre-line text-sm text-zinc-700">{car.description}</p>}
          {open && categories.length > 0 && (
            <Card className="space-y-3 p-4">
              <h2 className="font-semibold">Głosuj na to auto</h2>
              {viewer ? (
                <QuickVote carId={car.id} categories={categories.map((c) => ({ id: c.id, name: c.name, icon: c.icon }))} myVotes={myVotes} />
              ) : (
                <Link href={`/logowanie?next=${encodeURIComponent(`/e/${slug}/auta/${car.id}`)}`} className={buttonClass("default", "default", "w-full")}>
                  Zaloguj się, aby głosować
                </Link>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
