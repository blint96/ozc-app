"use client";

import { useActionState } from "react";
import { deleteCategoryAction, saveCategoryAction } from "./actions";
import { ActionForm, FormMessage, SubmitButton, fe } from "@/components/forms/form-bits";
import { Checkbox, Input } from "@/components/ui/input";

export interface CategoryValues {
  id?: string;
  name: string;
  description: string;
  icon: string;
  sortOrder: number;
  votes?: number;
}

export function CategoryRow({ eventId, c }: { eventId: string; c: CategoryValues }) {
  const [state, action, pending] = useActionState(saveCategoryAction, null);
  const [dState, dAction, dPending] = useActionState(deleteCategoryAction, null);
  return (
    <div className="space-y-2 rounded-lg border border-zinc-200 bg-white p-3" data-testid={`category-${c.name || "new"}`}>
      <ActionForm action={action} pending={pending} state={state} resetOnSuccess={!c.id} className="grid items-end gap-2 sm:grid-cols-[4rem_1fr_2fr_5rem_auto]">
        <input type="hidden" name="eventId" value={eventId} />
        {c.id && <input type="hidden" name="id" value={c.id} />}
        <Input name="icon" defaultValue={c.icon} placeholder="🏆" aria-label="Ikona" />
        <div>
          <Input name="name" defaultValue={c.name} placeholder="Nazwa kategorii" aria-label="Nazwa" aria-invalid={!!fe(state, "name")} />
          {fe(state, "name") && <p className="text-xs text-red-600">{fe(state, "name")}</p>}
        </div>
        <Input name="description" defaultValue={c.description} placeholder="Opis (opcjonalnie)" aria-label="Opis" />
        <Input name="sortOrder" type="number" defaultValue={c.sortOrder} aria-label="Kolejność" title="Kolejność" />
        <SubmitButton size="sm" variant={c.id ? "outline" : "default"}>
          {c.id ? "Zapisz" : "Dodaj"}
        </SubmitButton>
      </ActionForm>
      <FormMessage state={state} />
      {c.id && (
        <ActionForm action={dAction} pending={dPending} state={dState} className="flex flex-wrap items-center gap-3 text-sm" confirmText={`Usunąć kategorię „${c.name}”?`}>
          <input type="hidden" name="id" value={c.id} />
          <span className="text-xs text-zinc-500">{c.votes ?? 0} głosów</span>
          {!!c.votes && (
            <label className="flex items-center gap-1.5 text-xs">
              <Checkbox name="confirmVotes" /> potwierdzam usunięcie głosów
            </label>
          )}
          <SubmitButton size="sm" variant="ghost" className="text-red-700">
            Usuń
          </SubmitButton>
          {dState && !dState.ok && <span className="text-xs text-red-600">{dState.error}</span>}
        </ActionForm>
      )}
    </div>
  );
}
