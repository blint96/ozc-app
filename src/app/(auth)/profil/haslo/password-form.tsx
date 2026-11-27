"use client";

import { useActionState } from "react";
import { changePasswordAction } from "../../actions";
import { Field, Input } from "@/components/ui/input";
import { ActionForm, FormMessage, SubmitButton, fe } from "@/components/forms/form-bits";

export function PasswordForm({ forced }: { forced: boolean }) {
  const [state, action, pending] = useActionState(changePasswordAction, null);
  return (
    <ActionForm action={action} pending={pending} state={state} className="space-y-4">
      <FormMessage state={state} />
      {!forced && (
        <Field label="Obecne hasło" name="currentPassword" error={fe(state, "currentPassword")}>
          <Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required />
        </Field>
      )}
      <Field label="Nowe hasło" name="newPassword" error={fe(state, "newPassword")} hint="Min. 8 znaków.">
        <Input id="newPassword" name="newPassword" type="password" autoComplete="new-password" required />
      </Field>
      <Field label="Powtórz nowe hasło" name="newPasswordRepeat" error={fe(state, "newPasswordRepeat")}>
        <Input id="newPasswordRepeat" name="newPasswordRepeat" type="password" autoComplete="new-password" required />
      </Field>
      <SubmitButton pendingText="Zapisywanie…">Ustaw nowe hasło</SubmitButton>
    </ActionForm>
  );
}
