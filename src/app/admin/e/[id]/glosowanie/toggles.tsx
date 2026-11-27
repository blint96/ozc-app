"use client";

import { useActionState } from "react";
import { publishResultsAction, setVotingOpenAction } from "./actions";
import { ActionForm, SubmitButton } from "@/components/forms/form-bits";

export function VotingToggles({ eventId, open, published }: { eventId: string; open: boolean; published: boolean }) {
  const [vState, vAction, vPending] = useActionState(setVotingOpenAction, null);
  const [pState, pAction, pPending] = useActionState(publishResultsAction, null);
  const err = [vState, pState].find((s) => s && !s.ok);
  return (
    <div className="flex flex-wrap gap-2">
      <ActionForm action={vAction} pending={vPending} confirmText={open ? "Zamknąć głosowanie teraz?" : undefined}>
        <input type="hidden" name="eventId" value={eventId} />
        <input type="hidden" name="open" value={open ? "0" : "1"} />
        <SubmitButton variant={open ? "destructive" : "default"} data-testid="toggle-voting">
          {open ? "Zamknij głosowanie" : "Otwórz głosowanie"}
        </SubmitButton>
      </ActionForm>
      <ActionForm action={pAction} pending={pPending} confirmText={published ? undefined : "Opublikować wyniki? Uczestnicy zobaczą podium."}>
        <input type="hidden" name="eventId" value={eventId} />
        <input type="hidden" name="publish" value={published ? "0" : "1"} />
        <SubmitButton variant="outline" data-testid="toggle-results">
          {published ? "Ukryj wyniki" : "Opublikuj wyniki"}
        </SubmitButton>
      </ActionForm>
      {err && !err.ok && <p className="text-sm text-red-600">{err.error}</p>}
    </div>
  );
}
