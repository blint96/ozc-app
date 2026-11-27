"use client";

import { useActionState } from "react";
import { setReservationsLockedAction } from "./actions";
import { ActionForm, SubmitButton } from "@/components/forms/form-bits";

/** REQ-RES-013: przełącznik blokady rezerwacji. */
export function ReservationsLockToggle({ eventId, locked }: { eventId: string; locked: boolean }) {
  const [state, action, pending] = useActionState(setReservationsLockedAction, null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ActionForm
        action={action}
        pending={pending}
        confirmText={
          locked
            ? undefined
            : "Zablokować rezerwacje? Uczestnicy nie będą mogli rezerwować, zmieniać domku ani anulować (Ty nadal możesz)."
        }
      >
        <input type="hidden" name="eventId" value={eventId} />
        <input type="hidden" name="locked" value={locked ? "0" : "1"} />
        <SubmitButton variant={locked ? "default" : "destructive"} data-testid="toggle-reservations-lock">
          {locked ? "Odblokuj rezerwacje" : "Zablokuj rezerwacje"}
        </SubmitButton>
      </ActionForm>
      {state && !state.ok && <p className="text-sm text-red-600">{state.error}</p>}
    </div>
  );
}
