import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { isVotingOpen } from "@/domain/events";
import { getResults } from "@/domain/voting";
import { formatDateTime } from "@/lib/dates";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { VotingToggles } from "./toggles";
import { AutoRefresh } from "./auto-refresh";

export const metadata = { title: "Głosowanie — wyniki" };

/** REQ-VOTE-002, REQ-VOTE-006…008 */
export default async function AdminVoting({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await db.event.findUnique({ where: { id } });
  if (!event) notFound();
  const open = isVotingOpen(event, new Date());
  const results = await getResults(db, id);
  return (
    <div className="space-y-5">
      <AutoRefresh seconds={10} />
      <Card className="flex flex-wrap items-center gap-4 p-4">
        <div className="flex-1">
          <p className="font-semibold">
            Głosowanie: {open ? <Badge variant="green">otwarte</Badge> : <Badge variant="red">zamknięte</Badge>}{" "}
            Wyniki: {event.resultsPublished ? <Badge variant="green">opublikowane</Badge> : <Badge>ukryte</Badge>}
          </p>
          <p className="text-sm text-zinc-600">
            Okno: {event.votingOpensAt ? `${formatDateTime(event.votingOpensAt)} – ${formatDateTime(event.votingClosesAt)}` : "nie ustawiono"} · przełącznik ręczny:{" "}
            {event.votingManualOpen ? "włączony" : "wyłączony"} · głosujących: <strong data-testid="voters">{results.voters}</strong>
          </p>
        </div>
        <VotingToggles eventId={id} open={open} published={event.resultsPublished} />
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        {results.categories.map((c) => (
          <Card key={c.categoryId} className="p-4" data-testid={`results-${c.name}`}>
            <h2 className="mb-2 font-semibold">
              {c.icon} {c.name} <span className="text-sm font-normal text-zinc-500">({c.totalVotes} głosów)</span>
            </h2>
            {c.ranking.length === 0 ? (
              <p className="text-sm text-zinc-500">Brak głosów.</p>
            ) : (
              <table className="w-full text-sm">
                <tbody>
                  {c.ranking.map((r) => (
                    <tr key={r.carId} className="border-t border-zinc-100">
                      <td className="w-10 py-1.5 font-semibold tabular-nums">{r.rank}.</td>
                      <td className="py-1.5">
                        {r.startNumber !== null && <span className="text-zinc-400">#{r.startNumber} </span>}
                        {r.name} {r.tied && <Badge variant="yellow">remis</Badge>}
                      </td>
                      <td className="py-1.5 text-right tabular-nums">{r.votes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
