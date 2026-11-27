"use client";

import { useActionState } from "react";
import { X } from "lucide-react";
import { uploadHousePhotosAction, deleteHousePhotoAction } from "@/app/admin/e/[id]/mapa/actions";
import { ActionForm, FormMessage, SubmitButton } from "@/components/forms/form-bits";

/** REQ-MAP-004: zdjęcia domku (0–5). */
export function HousePhotos({ houseId, photos }: { houseId: string; photos: { id: string; url: string }[] }) {
  const [upState, upAction, upPending] = useActionState(uploadHousePhotosAction, null);
  const [, delAction, delPending] = useActionState(deleteHousePhotoAction, null);
  return (
    <div className="space-y-2">
      {photos.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {photos.map((p) => (
            <div key={p.id} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" className="aspect-square w-full rounded object-cover" />
              <ActionForm action={delAction} pending={delPending} className="absolute right-1 top-1" confirmText="Usunąć zdjęcie?">
                <input type="hidden" name="photoId" value={p.id} />
                <button type="submit" className="rounded bg-black/60 p-0.5 text-white cursor-pointer" aria-label="Usuń zdjęcie">
                  <X className="h-3.5 w-3.5" />
                </button>
              </ActionForm>
            </div>
          ))}
        </div>
      )}
      {photos.length < 5 && (
        <ActionForm action={upAction} pending={upPending} state={upState} resetOnSuccess className="space-y-2">
          <input type="hidden" name="houseId" value={houseId} />
          <input
            type="file"
            name="photos"
            multiple
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic"
            className="block w-full text-xs file:mr-2 file:rounded file:border-0 file:bg-zinc-100 file:px-2 file:py-1"
          />
          <FormMessage state={upState} />
          <SubmitButton size="sm" variant="outline" pendingText="Wysyłanie…">
            Dodaj zdjęcia
          </SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}
