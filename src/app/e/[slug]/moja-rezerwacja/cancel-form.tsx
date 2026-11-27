"use client";

import { useActionState } from "react";
import Link from "next/link";
import { cancelMyReservationAction } from "../reservation-actions";
import { ActionForm, FormMessage, SubmitButton } from "@/components/forms/form-bits";
import { Button, buttonClass } from "@/components/ui/button";

/** AC-RES-005: po terminie przycisk nieaktywny z informacją o kontakcie z organizatorem. */
export function CancelReservationForm({
  reservationId,
  disabled,
  locked = false,
  slug,
}: {
  reservationId: string;
  disabled: boolean;
  locked?: boolean;
  slug: string;
}) {
  const [state, action, pending] = useActionState(cancelMyReservationAction, null);
  if (state?.ok)
    return (
      <div className="space-y-2">
        <FormMessage state={state} />
        <Link href={`/e/${slug}/mapa`} className={buttonClass("outline")}>
          Wróć do mapy
        </Link>
      </div>
    );
  if (disabled)
    return (
      <div className="space-y-2">
        <Button variant="destructive" disabled data-testid="cancel-button">
          Anuluj rezerwację
        </Button>
        <p className="text-sm text-zinc-600" data-testid="cancel-disabled">
          {locked
            ? "Organizator zablokował zmiany w rezerwacjach — skontaktuj się z organizatorem."
            : "Zapisy są zakończone — skontaktuj się z organizatorem."}
        </p>
      </div>
    );
  return (
    <ActionForm
      action={action}
      pending={pending}
      state={state}
      confirmText="Na pewno anulować rezerwację? Twoje miejsce zostanie zwolnione."
    >
      <input type="hidden" name="reservationId" value={reservationId} />
      <FormMessage state={state} />
      <SubmitButton variant="destructive" pendingText="Anulowanie…" data-testid="cancel-button">
        Anuluj rezerwację
      </SubmitButton>
    </ActionForm>
  );
}
