import { getVisibleEvent } from "@/server/queries";
import { db } from "@/server/db";
import { getResults, podium } from "@/domain/voting";
import { Card } from "@/components/ui/card";
import { Trophy } from "lucide-react";

export const metadata = { title: "Wyniki" };

const MEDAL = ["🥇", "🥈", "🥉"];

/** REQ-VOTE-007 / AC-VOTE-006: bez publikacji — brak dostępu do liczby głosów. */
export default async function ResultsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { event } = await getVisibleEvent(slug);
  if (!event.resultsPublished) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center">
        <Trophy className="mx-auto h-12 w-12 text-zinc-300" />
        <p className="mt-3 text-lg font-medium" data-testid="results-hidden">
          Wyniki zostaną ogłoszone wkrótce
        </p>
      </div>
    );
  }
  const results = await getResults(db, event.id, { visibleOnly: true });
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <h1 className="text-2xl font-bold">Wyniki głosowania</h1>
      <div className="grid gap-4 md:grid-cols-2">
        {results.categories.map((c) => (
          <Card key={c.categoryId} className="p-5" data-testid={`podium-${c.name}`}>
            <h2 className="mb-3 text-lg font-semibold">
              {c.icon} {c.name}
            </h2>
            {c.ranking.length === 0 ? (
              <p className="text-sm text-zinc-500">Brak głosów.</p>
            ) : (
              <ol className="space-y-2">
                {podium(c.ranking).map((r) => (
                  <li key={r.carId} className="flex items-center gap-3">
                    <span className="text-2xl">{MEDAL[r.rank - 1]}</span>
                    <span className="font-medium">
                      {r.startNumber !== null && <span className="text-zinc-400">#{r.startNumber} </span>}
                      {r.name}
                    </span>
                    {r.tied && <span className="text-xs text-zinc-500">ex aequo</span>}
                  </li>
                ))}
              </ol>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
