"use client";

import { useActionState } from "react";
import { loginAction } from "../actions";
import { Field, Input } from "@/components/ui/input";
import { ActionForm, FormMessage, SubmitButton, fe } from "@/components/forms/form-bits";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(loginAction, null);
  return (
    <ActionForm action={action} pending={pending} state={state} className="space-y-4">
      <input type="hidden" name="next" value={next ?? "/"} />
      <FormMessage state={state} />
      <Field label="E-mail" name="email" error={fe(state, "email")}>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Hasło" name="password" error={fe(state, "password")}>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <SubmitButton className="w-full" size="lg" pendingText="Logowanie…">
        Zaloguj się
      </SubmitButton>
    </ActionForm>
  );
}
