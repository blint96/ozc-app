"use client";

import { useActionState } from "react";
import { deleteMyCarAction } from "../my-car-actions";
import { ActionForm, FormMessage, SubmitButton } from "@/components/forms/form-bits";

/** REQ-CAR-010: usunięcie własnego auta (tylko bez głosów). */
export function DeleteMyCarForm({ carId }: { carId: string }) {
  const [state, action, pending] = useActionState(deleteMyCarAction, null);
  return (
    <ActionForm action={action} pending={pending} state={state} className="space-y-2" confirmText="Usunąć zgłoszone auto wraz ze zdjęciami?">
      <input type="hidden" name="carId" value={carId} />
      <FormMessage state={state} />
      <SubmitButton variant="destructive" size="sm" data-testid="delete-my-car">
        Usuń auto
      </SubmitButton>
    </ActionForm>
  );
}
