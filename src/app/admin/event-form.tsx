"use client";

import { useActionState } from "react";
import type { ActionResult } from "@/server/action";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { ActionForm, FormMessage, SubmitButton, fe } from "@/components/forms/form-bits";

export interface EventFormValues {
  id?: string;
  name: string;
  slug: string;
  description: string;
  location: string;
  terms: string;
  startsAt: string;
  endsAt: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  reservationOpensAt: string;
  reservationClosesAt: string;
  cancellationDeadline: string;
  votingOpensAt: string;
  votingClosesAt: string;
}

export function EventForm({
  action,
  values,
  submitLabel,
}: {
  action: (p: ActionResult | null, fd: FormData) => Promise<ActionResult>;
  values: EventFormValues;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const dt = (name: keyof EventFormValues, label: string, hint?: string) => (
    <Field label={label} name={name} error={fe(state, name)} hint={hint}>
      <Input id={name} name={name} type="datetime-local" defaultValue={values[name] ?? ""} />
    </Field>
  );
  return (
    <ActionForm action={formAction} pending={pending} state={state} className="space-y-6">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <FormMessage state={state} />
      <section className="grid gap-4 sm:grid-cols-2">
        <Field label="Nazwa" name="name" error={fe(state, "name")}>
          <Input id="name" name="name" defaultValue={values.name} placeholder="OZC 2027" required />
        </Field>
        <Field label="Slug (adres URL)" name="slug" error={fe(state, "slug")} hint="np. ozc-2027 → /e/ozc-2027">
          <Input id="slug" name="slug" defaultValue={values.slug} placeholder="ozc-2027" required />
        </Field>
        <Field label="Miejsce" name="location" error={fe(state, "location")}>
          <Input id="location" name="location" defaultValue={values.location} />
        </Field>
        <Field label="Status" name="status" error={fe(state, "status")} hint="Szkic widzi tylko admin; archiwum = tylko do odczytu.">
          <Select id="status" name="status" defaultValue={values.status}>
            <option value="DRAFT">Szkic</option>
            <option value="PUBLISHED">Opublikowane</option>
            <option value="ARCHIVED">Zarchiwizowane</option>
          </Select>
        </Field>
        {dt("startsAt", "Początek zlotu")}
        {dt("endsAt", "Koniec zlotu")}
      </section>
      <Field label="Opis (markdown)" name="description" error={fe(state, "description")}>
        <Textarea id="description" name="description" rows={6} defaultValue={values.description} />
      </Field>
      <Field label="Regulamin wydarzenia (akceptowany przy rezerwacji)" name="terms" error={fe(state, "terms")}>
        <Textarea id="terms" name="terms" rows={4} defaultValue={values.terms} />
      </Field>
      <fieldset className="rounded-lg border border-zinc-200 p-4">
        <legend className="px-1 text-sm font-semibold">Zapisy na domki</legend>
        <p className="mb-3 text-xs text-zinc-500">Wszystkie daty w strefie Europe/Warsaw.</p>
        <div className="grid gap-4 sm:grid-cols-3">
          {dt("reservationOpensAt", "Otwarcie zapisów", "Puste = zapisy zamknięte")}
          {dt("reservationClosesAt", "Zamknięcie zapisów")}
          {dt("cancellationDeadline", "Termin anulowania", "Puste = do końca okna zapisów")}
        </div>
      </fieldset>
      <fieldset className="rounded-lg border border-zinc-200 p-4">
        <legend className="px-1 text-sm font-semibold">Głosowanie</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {dt("votingOpensAt", "Otwarcie głosowania")}
          {dt("votingClosesAt", "Zamknięcie głosowania")}
        </div>
        <p className="mt-2 text-xs text-zinc-500">Głosowanie można też otworzyć/zamknąć ręcznie w zakładce „Głosowanie”.</p>
      </fieldset>
      <SubmitButton pendingText="Zapisywanie…">{submitLabel}</SubmitButton>
    </ActionForm>
  );
}
