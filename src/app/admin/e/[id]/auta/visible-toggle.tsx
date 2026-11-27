"use client";

import { useActionState } from "react";
import { toggleCarVisibleAction } from "./actions";
import { ActionForm, SubmitButton } from "@/components/forms/form-bits";

/** REQ-CAR-007 */
export function VisibleToggle({ carId, visible }: { carId: string; visible: boolean }) {
  const [, action, pending] = useActionState(toggleCarVisibleAction, null);
  return (
    <ActionForm action={action} pending={pending} className="mt-1">
      <input type="hidden" name="carId" value={carId} />
      <input type="hidden" name="visible" value={visible ? "0" : "1"} />
      <SubmitButton variant="link" size="sm" className="h-6 text-xs">
        {visible ? "Ukryj" : "Opublikuj"}
      </SubmitButton>
    </ActionForm>
  );
}
