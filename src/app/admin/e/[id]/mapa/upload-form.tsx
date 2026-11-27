"use client";

import { useActionState } from "react";
import { uploadMapAction } from "./actions";
import { ActionForm, FormMessage, SubmitButton } from "@/components/forms/form-bits";

export function MapUploadForm({ eventId, replace }: { eventId: string; replace?: boolean }) {
  const [state, action, pending] = useActionState(uploadMapAction, null);
  return (
    <ActionForm action={action} pending={pending} state={state} className="space-y-3">
      <input type="hidden" name="eventId" value={eventId} />
      <input
        type="file"
        name="image"
        accept="image/jpeg,image/png,image/webp,image/svg+xml,image/heic,.heic"
        required
        data-testid="map-file"
        className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-zinc-100 file:px-3 file:py-2"
      />
      <FormMessage state={state} />
      <SubmitButton pendingText="Wysyłanie…">{replace ? "Podmień obraz" : "Wgraj plan"}</SubmitButton>
    </ActionForm>
  );
}
