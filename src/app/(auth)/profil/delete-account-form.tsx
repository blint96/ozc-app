"use client";

import { useActionState } from "react";
import { deleteAccountAction } from "../account-actions";
import { Field, Input } from "@/components/ui/input";
import { ActionForm, FormMessage, SubmitButton, fe } from "@/components/forms/form-bits";

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState(deleteAccountAction, null);
  return (
    <ActionForm action={action} pending={pending} state={state} className="space-y-3" confirmText="Na pewno usunąć konto? Tej operacji nie można cofnąć.">
      <FormMessage state={state} />
      <Field label="Potwierdź hasłem" name="delete-password" error={fe(state, "password")}>
        <Input id="delete-password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <SubmitButton variant="destructive" pendingText="Usuwanie…">
        Usuń konto na zawsze
      </SubmitButton>
    </ActionForm>
  );
}
