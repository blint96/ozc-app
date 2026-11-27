"use client";

import { useOptimistic, useState, useTransition } from "react";
import { castVoteAction } from "@/app/e/[slug]/vote-actions";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

/** REQ-VOTE-009: „Głosuj w kategorii X” na stronie auta. */
export function QuickVote({
  carId,
  categories,
  myVotes,
}: {
  carId: string;
  categories: { id: string; name: string; icon: string | null }[];
  myVotes: Record<string, string>;
}) {
  const [votes, setVote] = useOptimistic(myVotes, (s, cat: string) => ({ ...s, [cat]: carId }));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="space-y-2">
      {msg && <Alert variant={msg.ok ? "success" : "error"} data-testid={msg.ok ? "vote-success" : "vote-error"}>{msg.text}</Alert>}
      <div className="grid gap-2 sm:grid-cols-2">
        {categories.map((c) => {
          const here = votes[c.id] === carId;
          const elsewhere = votes[c.id] && !here;
          return (
            <Button
              key={c.id}
              variant={here ? "default" : "outline"}
              disabled={here || pending}
              data-testid={`quick-vote-${c.name}`}
              onClick={() =>
                startTransition(async () => {
                  setVote(c.id);
                  const r = await castVoteAction(c.id, carId);
                  setMsg(r.ok ? { ok: true, text: `${r.message} (${c.name})` } : { ok: false, text: r.error });
                })
              }
              // Długie nazwy kategorii mają się zawijać, a nie wychodzić poza przycisk.
              className="h-auto min-h-10 min-w-0 justify-start whitespace-normal py-2 text-left"
            >
              {c.icon && <span className="shrink-0">{c.icon}</span>}
              <span className="min-w-0 break-words">
                {here ? `Twój głos: ${c.name}` : elsewhere ? `Przenieś głos: ${c.name}` : `Głosuj: ${c.name}`}
              </span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}
