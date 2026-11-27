"use client";

import { useActionState } from "react";
import { deleteCarAction } from "../actions";
import { ActionForm, FormMessage, SubmitButton } from "@/components/forms/form-bits";
import { Checkbox } from "@/components/ui/input";

/** REQ-CAR-004: auto z głosami — wymagane potwierdzenie. */
export function DeleteCarForm({ carId, votes }: { carId: string; votes: number }) {
  const [state, action, pending] = useActionState(deleteCarAction, null);
  return (
    <ActionForm action={action} pending={pending} state={state} className="max-w-2xl space-y-3 rounded-lg border border-red-200 p-4" confirmText="Usunąć auto?">
      <input type="hidden" name="carId" value={carId} />
      <h2 className="font-semibold">Usuń auto</h2>
      <FormMessage state={state} />
      {votes > 0 && (
        <label className="flex items-start gap-2 text-sm">
          <Checkbox name="confirmVotes" className="mt-0.5" />
          <span>
            Auto ma <strong>{votes}</strong> oddanych głosów. Rozumiem, że zostaną usunięte (wpis w historii zmian).
          </span>
        </label>
      )}
      <SubmitButton variant="destructive" size="sm">
        Usuń auto
      </SubmitButton>
    </ActionForm>
  );
}
