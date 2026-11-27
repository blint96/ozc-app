"use client";

import { createContext, startTransition, useContext, useEffect, useRef, useSyncExternalStore } from "react";
import { useFormStatus } from "react-dom";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Loader2 } from "lucide-react";
import type { ActionResult } from "@/server/action";

const PendingContext = createContext(false);

/**
 * Formularz wołający akcję serwera BEZ automatycznego resetu pól (React 19 czyści formularz
 * po akcji — przy błędzie walidacji użytkownik traciłby wpisane dane).
 */
export function ActionForm({
  action,
  pending,
  state,
  confirmText,
  resetOnSuccess,
  children,
  ...props
}: Omit<React.FormHTMLAttributes<HTMLFormElement>, "action" | "onSubmit"> & {
  action: (fd: FormData) => void;
  pending: boolean;
  state?: ActionResult | null;
  confirmText?: string;
  resetOnSuccess?: boolean;
}) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnSuccess && state?.ok) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form
      ref={ref}
      // przed hydratacją przycisk jest nieaktywny; POST (nie GET) — hasło nigdy nie trafi do URL
      method="post"
      noValidate
      {...props}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirmText && !window.confirm(confirmText)) return;
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
        const fd = new FormData(e.currentTarget, submitter);
        startTransition(() => action(fd));
      }}
    >
      <PendingContext.Provider value={pending}>{children}</PendingContext.Provider>
    </form>
  );
}

const noop = () => () => {};
/** true dopiero po hydratacji (na serwerze i w pierwszym renderze klienta — false). */
export function useHydrated() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

export function SubmitButton({ children, pendingText, ...props }: ButtonProps & { pendingText?: string }) {
  const { pending: formPending } = useFormStatus();
  const ctxPending = useContext(PendingContext);
  const hydrated = useHydrated();
  const pending = formPending || ctxPending;
  return (
    <Button type="submit" {...props} disabled={pending || !hydrated || props.disabled}>
      {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {pending && pendingText ? pendingText : children}
    </Button>
  );
}

export function FormMessage({ state }: { state: ActionResult | null | undefined }) {
  if (!state) return null;
  if (!state.ok)
    return (
      <Alert variant="error" data-testid="form-error">
        {state.error}
      </Alert>
    );
  if (state.message)
    return (
      <Alert variant="success" data-testid="form-success">
        {state.message}
      </Alert>
    );
  return null;
}

export function fe(state: ActionResult | null | undefined, name: string): string | undefined {
  return state && !state.ok ? state.fieldErrors?.[name] : undefined;
}
