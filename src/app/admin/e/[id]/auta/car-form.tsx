"use client";

import { useActionState } from "react";
import { createCarAction, updateCarAction } from "./actions";
import { ActionForm, FormMessage, SubmitButton, fe } from "@/components/forms/form-bits";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/input";

export interface CarFormValues {
  carId?: string;
  name: string;
  startNumber: string;
  ownerName: string;
  ownerNick: string;
  year: string;
  description: string;
  visible: boolean;
}

/** REQ-CAR-001, REQ-CAR-007 */
export function CarForm({ eventId, values }: { eventId: string; values: CarFormValues }) {
  const [state, action, pending] = useActionState(values.carId ? updateCarAction : createCarAction, null);
  return (
    <ActionForm action={action} pending={pending} state={state} className="space-y-4">
      <input type="hidden" name="eventId" value={eventId} />
      {values.carId && <input type="hidden" name="carId" value={values.carId} />}
      <FormMessage state={state} />
      <Field label="Nazwa auta" name="name" error={fe(state, "name")}>
        <Input id="name" name="name" defaultValue={values.name} placeholder="Toyota Supra MK4" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Numer startowy" name="startNumber" error={fe(state, "startNumber")}>
          <Input id="startNumber" name="startNumber" inputMode="numeric" defaultValue={values.startNumber} />
        </Field>
        <Field label="Rocznik" name="year" error={fe(state, "year")}>
          <Input id="year" name="year" inputMode="numeric" defaultValue={values.year} />
        </Field>
        <Field label="Właściciel (tekst)" name="ownerName" error={fe(state, "ownerName")}>
          <Input id="ownerName" name="ownerName" defaultValue={values.ownerName} />
        </Field>
        <Field label="Powiąż z kontem uczestnika (nick)" name="ownerNick" error={fe(state, "ownerNick")} hint="Opcjonalnie">
          <Input id="ownerNick" name="ownerNick" defaultValue={values.ownerNick} />
        </Field>
      </div>
      <Field label="Opis" name="description" error={fe(state, "description")}>
        <Textarea id="description" name="description" rows={4} defaultValue={values.description} />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox name="visible" defaultChecked={values.visible} />
        Widoczne dla uczestników (galeria i głosowanie)
      </label>
      <SubmitButton pendingText="Zapisywanie…">{values.carId ? "Zapisz zmiany" : "Dodaj auto i przejdź do zdjęć"}</SubmitButton>
    </ActionForm>
  );
}
