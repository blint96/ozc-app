"use client";

import { useActionState, useState } from "react";
import {
  adminCancelAction,
  adminManualReservationAction,
  adminMoveAction,
  adminNoteAction,
  adminPaidAmountAction,
  adminPaymentAction,
} from "./actions";
import { ActionForm, FormMessage, SubmitButton, fe } from "@/components/forms/form-bits";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type HouseOpt = { id: string; name: string; free: number; active: boolean };

export function ReservationRowActions({
  reservation,
  houses,
}: {
  reservation: { id: string; houseId: string; status: string; paid: boolean; paidAmountZl: string; adminNote: string };
  houses: HouseOpt[];
}) {
  const [cState, cAction, cPending] = useActionState(adminCancelAction, null);
  const [mState, mAction, mPending] = useActionState(adminMoveAction, null);
  const [pState, pAction, pPending] = useActionState(adminPaymentAction, null);
  const [nState, nAction, nPending] = useActionState(adminNoteAction, null);
  const [aState, aAction, aPending] = useActionState(adminPaidAmountAction, null);
  const [showMove, setShowMove] = useState(false);
  const err = [cState, mState, pState, nState, aState].find((s) => s && !s.ok);
  const active = reservation.status === "CONFIRMED";
  return (
    <div className="flex min-w-64 flex-col gap-2">
      {active && (
        <div className="flex flex-wrap gap-1">
          <ActionForm action={pAction} pending={pPending}>
            <input type="hidden" name="reservationId" value={reservation.id} />
            <input type="hidden" name="paid" value={reservation.paid ? "0" : "1"} />
            <SubmitButton size="sm" variant={reservation.paid ? "outline" : "secondary"} data-testid="toggle-paid">
              {reservation.paid ? "Cofnij wpłatę" : "Oznacz opłacone"}
            </SubmitButton>
          </ActionForm>
          <Button size="sm" variant="outline" onClick={() => setShowMove((v) => !v)}>
            Przenieś
          </Button>
          <ActionForm action={cAction} pending={cPending} confirmText="Anulować tę rezerwację?">
            <input type="hidden" name="reservationId" value={reservation.id} />
            <SubmitButton size="sm" variant="ghost" className="text-red-700" data-testid="admin-cancel">
              Anuluj
            </SubmitButton>
          </ActionForm>
        </div>
      )}
      {active && showMove && (
        <ActionForm action={mAction} pending={mPending} className="flex gap-1">
          <input type="hidden" name="reservationId" value={reservation.id} />
          <Select name="houseId" className="h-8 text-xs" defaultValue="" aria-label="Nowy domek">
            <option value="" disabled>
              Wybierz domek…
            </option>
            {houses
              .filter((h) => h.id !== reservation.houseId)
              .map((h) => (
                <option key={h.id} value={h.id} disabled={h.free <= 0}>
                  {h.name} ({h.free} wolne{h.active ? "" : ", nieaktywny"})
                </option>
              ))}
          </Select>
          <SubmitButton size="sm">OK</SubmitButton>
        </ActionForm>
      )}
      {active && (
        <ActionForm action={aAction} pending={aPending} className="flex items-center gap-1">
          <input type="hidden" name="reservationId" value={reservation.id} />
          <Input
            key={reservation.paidAmountZl}
            name="paidAmount"
            defaultValue={reservation.paidAmountZl}
            inputMode="decimal"
            className="h-8 w-24 text-xs"
            placeholder="Wpłata zł"
            aria-label="Kwota wpłaty (zł)"
            data-testid="paid-amount"
          />
          <span className="text-xs text-zinc-500">zł</span>
          <SubmitButton size="sm" variant="ghost" data-testid="save-paid-amount">
            Zapisz
          </SubmitButton>
        </ActionForm>
      )}
      <ActionForm action={nAction} pending={nPending} state={nState} className="flex gap-1">
        <input type="hidden" name="reservationId" value={reservation.id} />
        <Textarea name="adminNote" defaultValue={reservation.adminNote} rows={1} className="min-h-8 py-1 text-xs" placeholder="Notatka admina" aria-label="Notatka admina" />
        <SubmitButton size="sm" variant="ghost">
          Zapisz
        </SubmitButton>
      </ActionForm>
      {err && !err.ok && <p className="text-xs text-red-600" role="alert">{err.error}</p>}
    </div>
  );
}

export function ManualReservationForm({ eventId, houses }: { eventId: string; houses: HouseOpt[] }) {
  const [state, action, pending] = useActionState(adminManualReservationAction, null);
  return (
    <ActionForm action={action} pending={pending} state={state} resetOnSuccess className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="eventId" value={eventId} />
      <Field label="Domek" name="houseId" error={fe(state, "houseId")}>
        <Select id="houseId" name="houseId" defaultValue="">
          <option value="" disabled>
            Wybierz…
          </option>
          {houses.map((h) => (
            <option key={h.id} value={h.id} disabled={h.free <= 0}>
              {h.name} ({h.free} wolne)
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Podpis (widoczny w domku)" name="contactName" error={fe(state, "contactName")}>
        <Input id="contactName" name="contactName" />
      </Field>
      <Field label="Kontakt (tylko admin)" name="contactInfo" error={fe(state, "contactInfo")}>
        <Input id="contactInfo" name="contactInfo" />
      </Field>
      <div className="sm:col-span-3 space-y-2">
        <FormMessage state={state} />
        <SubmitButton pendingText="Dodawanie…">Dodaj rezerwację</SubmitButton>
      </div>
    </ActionForm>
  );
}
