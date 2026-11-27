"use client";

import { useActionState } from "react";
import { deleteEventAction } from "../../event-actions";
import { ActionForm, FormMessage, SubmitButton } from "@/components/forms/form-bits";

export function DeleteEventForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(deleteEventAction, null);
  return (
    <ActionForm
      action={action}
      pending={pending}
      state={state}
      className="rounded-lg border border-red-200 p-4"
      confirmText="Na pewno usunąć ten szkic wydarzenia? Tej operacji nie można cofnąć."
    >
      <input type="hidden" name="id" value={id} />
      <h2 className="mb-2 font-semibold">Usuń wydarzenie</h2>
      <p className="mb-3 text-sm text-zinc-600">Dostępne tylko dla szkicu bez rezerwacji.</p>
      <FormMessage state={state} />
      <SubmitButton variant="destructive" size="sm">
        Usuń szkic
      </SubmitButton>
    </ActionForm>
  );
}
