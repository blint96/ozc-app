"use client";

import { useActionState } from "react";
import { resetPasswordAction, setRoleAction } from "./actions";
import { ActionForm, SubmitButton } from "@/components/forms/form-bits";

export function UserRowActions({ userId, role, isSelf }: { userId: string; role: string; isSelf: boolean }) {
  const [resetState, resetAction, resetPending] = useActionState(resetPasswordAction, null);
  const [roleState, roleAction, rolePending] = useActionState(setRoleAction, null);
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        <ActionForm
          action={resetAction}
          pending={resetPending}
          confirmText="Ustawić hasło tymczasowe? Użytkownik zostanie wylogowany ze wszystkich urządzeń."
        >
          <input type="hidden" name="userId" value={userId} />
          <SubmitButton variant="outline" size="sm">
            Resetuj hasło
          </SubmitButton>
        </ActionForm>
        {!isSelf && (
          <ActionForm action={roleAction} pending={rolePending}>
            <input type="hidden" name="userId" value={userId} />
            <input type="hidden" name="role" value={role === "ADMIN" ? "PARTICIPANT" : "ADMIN"} />
            <SubmitButton variant="ghost" size="sm">
              {role === "ADMIN" ? "Odbierz admina" : "Nadaj admina"}
            </SubmitButton>
          </ActionForm>
        )}
      </div>
      {resetState?.ok && resetState.data && (
        <p className="rounded bg-amber-50 px-2 py-1 text-sm text-amber-900" data-testid="temp-password">
          Hasło tymczasowe (pokazywane tylko raz): <code className="font-mono font-bold">{resetState.data.tempPassword}</code>
        </p>
      )}
      {resetState && !resetState.ok && <p className="text-sm text-red-600">{resetState.error}</p>}
      {roleState && !roleState.ok && <p className="text-sm text-red-600">{roleState.error}</p>}
    </div>
  );
}
