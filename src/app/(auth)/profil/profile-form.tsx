"use client";

import { useActionState } from "react";
import { updateProfileAction } from "../actions";
import { Field, Input } from "@/components/ui/input";
import { ActionForm, FormMessage, SubmitButton, fe } from "@/components/forms/form-bits";

export function ProfileForm({
  user,
}: {
  user: { nickname: string; firstName: string | null; lastName: string | null; phone: string | null };
}) {
  const [state, action, pending] = useActionState(updateProfileAction, null);
  return (
    <ActionForm action={action} pending={pending} state={state} className="space-y-4">
      <FormMessage state={state} />
      <Field label="Nick" name="nickname" error={fe(state, "nickname")} hint="Widoczny dla innych uczestników.">
        <Input id="nickname" name="nickname" defaultValue={user.nickname} required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Imię" name="firstName" error={fe(state, "firstName")}>
          <Input id="firstName" name="firstName" defaultValue={user.firstName ?? ""} />
        </Field>
        <Field label="Nazwisko" name="lastName" error={fe(state, "lastName")}>
          <Input id="lastName" name="lastName" defaultValue={user.lastName ?? ""} />
        </Field>
      </div>
      <Field label="Telefon" name="phone" error={fe(state, "phone")}>
        <Input id="phone" name="phone" type="tel" defaultValue={user.phone ?? ""} />
      </Field>
      <SubmitButton pendingText="Zapisywanie…">Zapisz</SubmitButton>
    </ActionForm>
  );
}
