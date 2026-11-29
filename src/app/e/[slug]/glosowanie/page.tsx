import Link from "next/link";
import { db } from "@/server/db";
import { getVisibleEvent } from "@/server/queries";
import { requireUserPage } from "@/server/auth/current";
import { isVotingOpen } from "@/domain/events";
import { getMyVotes } from "@/domain/voting";
import { mainPhoto, publicCarWhere } from "@/domain/cars";
import { uploadUrl } from "@/server/uploads";
import { formatDateTime } from "@/lib/dates";
import { Card } from "@/components/ui/card";
import { VoteBoard } from "@/components/voting/VoteBoard";

export const metadata = { title: "Głosowanie" };

/** REQ-VOTE-003 */
export default async function VotingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { event } = await getVisibleEvent(slug);
  const user = await requireUserPage(`/e/${slug}/glosowanie`);
  const open = isVotingOpen(event, new Date());
  const [categories, cars, myVotes] = await Promise.all([
    db.votingCategory.findMany({ where: { eventId: event.id }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.car.findMany({
      where: { eventId: event.id, ...publicCarWhere },
      orderBy: [{ sortOrder: "asc" }, { startNumber: "asc" }],
      include: { photos: true },
    }),
    getMyVotes(db, event.id, user.id),
  ]);
  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-6">
      <h1 className="text-2xl font-bold">Głosowanie</h1>
      {!open ? (
        <Card className="p-6 text-center" data-testid="voting-closed">
          <p className="font-medium">Głosowanie jest zamknięte.</p>
          <p className="mt-1 text-sm text-zinc-600">
            {event.votingOpensAt && event.votingOpensAt > new Date()
              ? `Otwarcie: ${formatDateTime(event.votingOpensAt)}.`
              : "Organizator otworzy je w trakcie zlotu."}
          </p>
          {event.resultsPublished && (
            <Link href={`/e/${slug}/wyniki`} className="mt-3 inline-block text-primary underline">
              Zobacz wyniki
            </Link>
          )}
        </Card>
      ) : categories.length === 0 || cars.length === 0 ? (
        <p className="text-zinc-500">Kategorie i auta pojawią się wkrótce.</p>
      ) : (
        <VoteBoard
          categories={categories.map((c) => ({ id: c.id, name: c.name, description: c.description, icon: c.icon }))}
          cars={cars.map((c) => {
            const m = mainPhoto(c.photos);
            return { id: c.id, name: c.name, startNumber: c.startNumber, thumb: m ? uploadUrl(m.thumbPath) : null };
          })}
          myVotes={myVotes}
        />
      )}
    </div>
  );
}
