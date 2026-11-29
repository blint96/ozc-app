"use client";

import { useActionState } from "react";
import { approveCarAction, revokeCarApprovalAction } from "../actions";
import { ActionForm, FormMessage, SubmitButton, fe } from "@/components/forms/form-bits";
import { Field, Input } from "@/components/ui/input";
import { CarApprovalBadge } from "@/components/cars/CarApprovalBadge";

/** REQ-CAR-011, REQ-CAR-012: akceptacja / cofnięcie akceptacji zgłoszonego auta. */
export function ApprovalPanel({
  carId,
  approval,
  revokeReason,
  submittedBy,
  votes,
}: {
  carId: string;
  approval: "PENDING" | "APPROVED" | "REVOKED";
  revokeReason: string | null;
  submittedBy: string | null;
  votes: number;
}) {
  const [approveState, approve, approvePending] = useActionState(approveCarAction, null);
  const [revokeState, revoke, revokePending] = useActionState(revokeCarApprovalAction, null);
  return (
    <section className="max-w-2xl space-y-3 rounded-lg border border-zinc-200 p-4" data-testid="approval-panel">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold">Akceptacja</h2>
        <CarApprovalBadge approval={approval} />
        {submittedBy && <span className="text-sm text-zinc-500">zgłosił(a): {submittedBy}</span>}
      </div>
      {approval === "REVOKED" && revokeReason && <p className="text-sm text-zinc-600">Powód cofnięcia: {revokeReason}</p>}
      <FormMessage state={approveState} />
      <FormMessage state={revokeState} />
      {approval !== "APPROVED" ? (
        <ActionForm action={approve} pending={approvePending}>
          <input type="hidden" name="carId" value={carId} />
          <SubmitButton data-testid="approve-car">{approval === "REVOKED" ? "Zaakceptuj ponownie" : "Zatwierdź"}</SubmitButton>
        </ActionForm>
      ) : (
        <ActionForm
          action={revoke}
          pending={revokePending}
          className="space-y-2"
          confirmText={`Cofnąć akceptację? Auto zniknie z galerii i głosowania.${votes ? ` Oddane głosy (${votes}) zostaną w bazie i wrócą po ponownej akceptacji.` : ""}`}
        >
          <input type="hidden" name="carId" value={carId} />
          <Field label="Powód (widoczny dla właściciela)" name="reason" error={fe(revokeState, "reason")} hint="Opcjonalnie">
            <Input id="reason" name="reason" maxLength={500} />
          </Field>
          <SubmitButton variant="destructive" size="sm" data-testid="revoke-car">
            Cofnij akceptację
          </SubmitButton>
        </ActionForm>
      )}
    </section>
  );
}
