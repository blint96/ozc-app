"use client";

import { useActionState, useState } from "react";
import { duplicateEventAction } from "./event-actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { ActionForm, FormMessage, SubmitButton, fe } from "@/components/forms/form-bits";
import { Copy } from "lucide-react";

/** REQ-EVT-007 */
export function DuplicateEventButton({ sourceId, sourceName }: { sourceId: string; sourceName: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(duplicateEventAction, null);
  const next = sourceName.replace(/\d{4}/, (y) => String(Number(y) + 1));
  const suggestedName = next === sourceName ? `${sourceName} (kopia)` : next;
  const slug = suggestedName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (!open)
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Copy className="h-4 w-4" /> Duplikuj
      </Button>
    );
  return (
    <ActionForm action={action} pending={pending} state={state} className="w-full space-y-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 sm:w-96">
      <input type="hidden" name="sourceId" value={sourceId} />
      <p className="text-sm text-zinc-600">Kopiuje mapę, domki i kategorie (bez rezerwacji, aut i głosów).</p>
      <FormMessage state={state} />
      <Field label="Nazwa" name={`dup-name-${sourceId}`} error={fe(state, "name")}>
        <Input id={`dup-name-${sourceId}`} name="name" defaultValue={suggestedName} />
      </Field>
      <Field label="Slug" name={`dup-slug-${sourceId}`} error={fe(state, "slug")}>
        <Input id={`dup-slug-${sourceId}`} name="slug" defaultValue={slug} />
      </Field>
      <div className="flex gap-2">
        <SubmitButton size="sm" pendingText="Kopiowanie…">
          Utwórz kopię
        </SubmitButton>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Anuluj
        </Button>
      </div>
    </ActionForm>
  );
}
