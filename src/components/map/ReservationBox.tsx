"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";
import { reserveAction, moveMyReservationAction } from "@/app/e/[slug]/reservation-actions";
import { ActionForm, FormMessage, SubmitButton, fe } from "@/components/forms/form-bits";
import { Button, buttonClass } from "@/components/ui/button";
import { Checkbox, Textarea } from "@/components/ui/input";
import type { HouseState } from "@/domain/map";

export interface ReservationContext {
  eventId: string;
  slug: string;
  loggedIn: boolean;
  windowOpen: boolean;
  windowMessage: string | null; // np. „Zapisy od 1 marca 2026, 20:00”
  terms: string | null;
  myReservation: { id: string; houseId: string; houseName: string } | null;
}

/** REQ-RES-001, AC-RES-004, AC-MAP-003, AC-MAP-005, AC-EVT-002 */
export function ReservationBox({
  ctx,
  houseId,
  houseName,
  state,
  onChanged,
}: {
  ctx: ReservationContext;
  houseId: string;
  houseName: string;
  state: HouseState;
  onChanged: () => void;
}) {
  const [resState, resAction, resPending] = useActionState(reserveAction, null);
  const [moveState, moveAction, movePending] = useActionState(moveMyReservationAction, null);
  useEffect(() => {
    if (resState || moveState) onChanged();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resState, moveState]);

  const last = moveState ?? resState;
  if (last?.ok) {
    return (
      <div className="space-y-2">
        <FormMessage state={last} />
        <Link href={`/e/${ctx.slug}/moja-rezerwacja`} className={buttonClass("outline", "default", "w-full")}>
          Moja rezerwacja
        </Link>
      </div>
    );
  }

  if (!ctx.loggedIn) {
    const next = `/e/${ctx.slug}/mapa?house=${houseId}`;
    return (
      <div className="space-y-2">
        {!ctx.windowOpen && ctx.windowMessage && <p className="text-sm text-zinc-600">{ctx.windowMessage}</p>}
        <Link
          href={`/logowanie?next=${encodeURIComponent(next)}`}
          className={buttonClass("default", "lg", "w-full")}
          data-testid="reserve-login"
        >
          Zaloguj się, aby zarezerwować
        </Link>
        <p className="text-center text-xs text-zinc-500">
          Nie masz konta?{" "}
          <Link href={`/rejestracja?next=${encodeURIComponent(next)}`} className="text-primary underline">
            Załóż konto
          </Link>
        </p>
      </div>
    );
  }

  if (ctx.myReservation?.houseId === houseId) {
    return (
      <div className="space-y-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
        <p className="font-medium">★ To Twój domek.</p>
        <Link href={`/e/${ctx.slug}/moja-rezerwacja`} className={buttonClass("outline", "sm")}>
          Zarządzaj rezerwacją
        </Link>
      </div>
    );
  }

  const disabledReason = !ctx.windowOpen
    ? (ctx.windowMessage ?? "Zapisy są zamknięte.")
    : state === "inactive"
      ? "Ten domek jest niedostępny do rezerwacji."
      : state === "full"
        ? "Brak wolnych miejsc w tym domku."
        : null;

  if (disabledReason) {
    return (
      <div className="space-y-2">
        <Button className="w-full" size="lg" disabled data-testid="reserve-button">
          {ctx.myReservation ? "Przenieś się do tego domku" : "Rezerwuj"}
        </Button>
        <p className="text-sm text-zinc-600" data-testid="reserve-disabled-reason">
          {disabledReason}
        </p>
      </div>
    );
  }

  if (ctx.myReservation) {
    return (
      <ActionForm
        action={moveAction}
        pending={movePending}
        state={moveState}
        className="space-y-2"
        confirmText={`Przenieść Twoją rezerwację z „${ctx.myReservation.houseName}” do „${houseName}”?`}
      >
        <input type="hidden" name="reservationId" value={ctx.myReservation.id} />
        <input type="hidden" name="houseId" value={houseId} />
        <p className="text-sm text-zinc-600">
          Masz już miejsce w domku <strong>{ctx.myReservation.houseName}</strong>.
        </p>
        <FormMessage state={moveState} />
        <SubmitButton className="w-full" size="lg" pendingText="Przenoszenie…" data-testid="move-button">
          Przenieś się do tego domku
        </SubmitButton>
      </ActionForm>
    );
  }

  return (
    <ActionForm action={resAction} pending={resPending} state={resState} className="space-y-3">
      <input type="hidden" name="eventId" value={ctx.eventId} />
      <input type="hidden" name="houseId" value={houseId} />
      <FormMessage state={resState} />
      <div className="space-y-1">
        <label htmlFor="notes" className="text-sm font-medium">
          Uwagi (opcjonalnie)
        </label>
        <Textarea id="notes" name="notes" rows={2} maxLength={500} placeholder="np. przyjadę w piątek w nocy" />
      </div>
      <div>
        <label className="flex items-start gap-2 text-sm">
          <Checkbox name="acceptTerms" className="mt-0.5" data-testid="accept-terms" />
          <span>Akceptuję regulamin wydarzenia</span>
        </label>
        {ctx.terms && (
          <details className="mt-1 text-xs text-zinc-600">
            <summary className="cursor-pointer">Pokaż regulamin</summary>
            <p className="mt-1 whitespace-pre-line">{ctx.terms}</p>
          </details>
        )}
        {fe(resState, "acceptTerms") && <p className="mt-1 text-sm text-red-600">{fe(resState, "acceptTerms")}</p>}
      </div>
      <SubmitButton className="w-full" size="lg" pendingText="Rezerwuję…" data-testid="reserve-button">
        Rezerwuj miejsce
      </SubmitButton>
    </ActionForm>
  );
}
