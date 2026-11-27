"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Check, CircleDashed } from "lucide-react";
import { castVoteAction } from "@/app/e/[slug]/vote-actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface VoteCategory {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
}
export interface VoteCar {
  id: string;
  name: string;
  startNumber: number | null;
  thumb: string | null;
}

/** REQ-VOTE-003 / AC-VOTE-001: lista kategorii, siatka aut, postęp „2/3”. */
export function VoteBoard({ categories, cars, myVotes }: { categories: VoteCategory[]; cars: VoteCar[]; myVotes: Record<string, string> }) {
  const [votes, setVote] = useOptimistic(myVotes, (s, [cat, car]: [string, string]) => ({ ...s, [cat]: car }));
  const [pickedCat, setPickedCat] = useState<string | null>(categories.find((c) => !myVotes[c.id])?.id ?? categories[0]?.id ?? null);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const done = categories.filter((c) => votes[c.id]).length;
  const cat = categories.find((c) => c.id === pickedCat) ?? null;
  const choice = cat ? (selected[cat.id] ?? votes[cat.id]) : undefined;

  const submit = () => {
    if (!cat || !choice) return;
    setMsg(null);
    startTransition(async () => {
      setVote([cat.id, choice]);
      const r = await castVoteAction(cat.id, choice);
      setMsg(r.ok ? { ok: true, text: `${r.message} (${cat.name})` } : { ok: false, text: r.error });
      if (r.ok) {
        const next = categories.find((c) => c.id !== cat.id && !votes[c.id]);
        if (next) setPickedCat(next.id);
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-200">
          <div className="h-full bg-primary transition-all" style={{ width: `${categories.length ? (done / categories.length) * 100 : 0}%` }} />
        </div>
        <span className="text-sm font-semibold tabular-nums" data-testid="vote-progress">
          {done}/{categories.length} kategorii
        </span>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={c.id === pickedCat}
            onClick={() => {
              setPickedCat(c.id);
              setMsg(null);
            }}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm cursor-pointer",
              c.id === pickedCat ? "border-primary bg-primary text-white" : "border-zinc-300 bg-white",
            )}
            data-testid={`cat-tab-${c.name}`}
            data-voted={votes[c.id] ? "true" : "false"}
          >
            {votes[c.id] ? <Check className="h-4 w-4" aria-label="zagłosowano" /> : <CircleDashed className="h-4 w-4" aria-label="jeszcze nie głosowano" />}
            {c.icon} {c.name}
          </button>
        ))}
      </div>
      {msg && (
        <Alert variant={msg.ok ? "success" : "error"} data-testid={msg.ok ? "vote-success" : "vote-error"}>
          {msg.text}
        </Alert>
      )}
      {cat && (
        <div className="space-y-3">
          {cat.description && <p className="text-sm text-zinc-600">{cat.description}</p>}
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" role="radiogroup" aria-label={`Wybierz auto w kategorii ${cat.name}`}>
            {cars.map((car) => {
              const isChoice = choice === car.id;
              const isVoted = votes[cat.id] === car.id;
              return (
                <li key={car.id}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={isChoice}
                    onClick={() => setSelected((s) => ({ ...s, [cat.id]: car.id }))}
                    className={cn(
                      "relative block w-full overflow-hidden rounded-xl border-2 bg-white text-left cursor-pointer",
                      isChoice ? "border-primary ring-2 ring-primary/30" : "border-zinc-200",
                    )}
                    data-testid={`vote-car-${car.name}`}
                  >
                    <div className="aspect-[4/3] bg-zinc-100">
                      {car.thumb && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={car.thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
                      )}
                    </div>
                    <p className="p-2 text-sm font-medium leading-tight">
                      {car.startNumber !== null && <span className="text-zinc-500">#{car.startNumber} </span>}
                      {car.name}
                    </p>
                    {isVoted && <span className="absolute right-2 top-2 rounded-full bg-primary px-2 py-0.5 text-xs text-white">Twój głos</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="sticky bottom-3 z-10">
            <Button size="lg" className="w-full shadow-lg" onClick={submit} disabled={!choice || pending || choice === votes[cat.id]} data-testid="cast-vote">
              {pending ? "Zapisywanie…" : votes[cat.id] && choice !== votes[cat.id] ? "Zmień głos" : votes[cat.id] ? "Głos oddany" : "Oddaj głos"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
