"use client";

import { useActionState } from "react";
import type { ActionResult } from "@/server/action";
import { ActionForm, FormMessage, SubmitButton, fe } from "@/components/forms/form-bits";
import { Field, Input, Textarea } from "@/components/ui/input";

export interface MyCarFormValues {
  eventId: string;
  carId?: string;
  name: string;
  year: string;
  description: string;
}

/** REQ-CAR-008, REQ-CAR-010: formularz zgłoszenia / edycji auta przez uczestnika. */
export function MyCarForm({
  action,
  values,
  submitLabel,
}: {
  action: (p: ActionResult | null, fd: FormData) => Promise<ActionResult>;
  values: MyCarFormValues;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <ActionForm action={formAction} pending={pending} state={state} className="space-y-4" data-testid="my-car-form">
      <input type="hidden" name="eventId" value={values.eventId} />
      {values.carId && <input type="hidden" name="carId" value={values.carId} />}
      <FormMessage state={state} />
      <Field label="Nazwa auta" name="name" error={fe(state, "name")}>
        <Input id="name" name="name" defaultValue={values.name} placeholder="np. Toyota Supra MK4" maxLength={120} />
      </Field>
      <Field label="Rocznik" name="year" error={fe(state, "year")} hint="Opcjonalnie">
        <Input id="year" name="year" inputMode="numeric" defaultValue={values.year} />
      </Field>
      <Field label="Opis" name="description" error={fe(state, "description")} hint="Opcjonalnie — modyfikacje, historia auta…">
        <Textarea id="description" name="description" rows={4} defaultValue={values.description} />
      </Field>
      <SubmitButton pendingText="Zapisywanie…">{submitLabel}</SubmitButton>
    </ActionForm>
  );
}
