"use client";

import { useActionState } from "react";
import Link from "next/link";
import { registerAction } from "../actions";
import { Checkbox, Field, Input } from "@/components/ui/input";
import { ActionForm, FormMessage, SubmitButton, fe } from "@/components/forms/form-bits";

export function RegisterForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(registerAction, null);
  return (
    <ActionForm action={action} pending={pending} state={state} className="space-y-4">
      <input type="hidden" name="next" value={next ?? "/"} />
      <FormMessage state={state} />
      <Field label="E-mail (login)" name="email" error={fe(state, "email")}>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field
        label="Nick (ksywka)"
        name="nickname"
        error={fe(state, "nickname")}
        hint="Widoczny dla innych uczestników, np. na liście osób w domku. 3–24 znaki."
      >
        <Input id="nickname" name="nickname" autoComplete="nickname" required minLength={3} maxLength={24} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Hasło" name="password" error={fe(state, "password")} hint="Min. 8 znaków, nie z listy popularnych.">
          <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} />
        </Field>
        <Field label="Powtórz hasło" name="passwordRepeat" error={fe(state, "passwordRepeat")}>
          <Input id="passwordRepeat" name="passwordRepeat" type="password" autoComplete="new-password" required />
        </Field>
      </div>
      <details className="rounded-md border border-zinc-200 p-3">
        <summary className="cursor-pointer text-sm font-medium">Dane opcjonalne (widoczne tylko dla organizatora)</summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Imię" name="firstName" error={fe(state, "firstName")}>
            <Input id="firstName" name="firstName" autoComplete="given-name" />
          </Field>
          <Field label="Nazwisko" name="lastName" error={fe(state, "lastName")}>
            <Input id="lastName" name="lastName" autoComplete="family-name" />
          </Field>
          <Field label="Telefon" name="phone" error={fe(state, "phone")} className="sm:col-span-2">
            <Input id="phone" name="phone" type="tel" autoComplete="tel" />
          </Field>
        </div>
      </details>
      <div>
        <label className="flex items-start gap-2 text-sm">
          <Checkbox name="acceptTerms" id="acceptTerms" className="mt-0.5" />
          <span>
            Akceptuję{" "}
            <Link href="/regulamin" target="_blank" className="text-primary underline">
              regulamin i zasady przetwarzania danych (RODO)
            </Link>
          </span>
        </label>
        {fe(state, "acceptTerms") && (
          <p className="mt-1 text-sm text-red-600" role="alert">
            {fe(state, "acceptTerms")}
          </p>
        )}
      </div>
      <SubmitButton className="w-full" size="lg" pendingText="Zakładanie konta…">
        Załóż konto
      </SubmitButton>
    </ActionForm>
  );
}
