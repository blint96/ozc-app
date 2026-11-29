"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Star, Trash2, Upload } from "lucide-react";
import type { ActionResult } from "@/server/action";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

const MAX = 10;
const MAX_MB = 15;
const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";

/** Akcje serwera — admin (REQ-CAR-002) albo właściciel zgłoszenia (REQ-CAR-010); autoryzacja po stronie akcji. */
export interface CarPhotoActions {
  upload: (carId: string, fd: FormData) => Promise<ActionResult>;
  reorder: (carId: string, ids: string[]) => Promise<ActionResult>;
  setMain: (carId: string, photoId: string) => Promise<ActionResult>;
  remove: (carId: string, photoId: string) => Promise<ActionResult>;
}

/** REQ-CAR-002, REQ-CAR-010: wiele plików naraz, drag & drop, zdjęcie główne, zmiana kolejności. */
export function PhotoManager({
  carId,
  photos,
  actions,
}: {
  carId: string;
  photos: { id: string; url: string; isMain: boolean }[];
  actions: CarPhotoActions;
}) {
  const router = useRouter();
  const [order, setOrder] = useState(photos);
  const [prevPhotos, setPrevPhotos] = useState(photos);
  if (prevPhotos !== photos) {
    setPrevPhotos(photos);
    setOrder(photos);
  }
  const [progress, setProgress] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [over, setOver] = useState(false);
  const [pending, startTransition] = useTransition();
  const dragId = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function upload(files: File[]) {
    setErrors([]);
    const free = MAX - order.length;
    const errs: string[] = [];
    if (files.length > free) errs.push(`Można dodać jeszcze ${free} zdjęć (max ${MAX}).`);
    const batch = files.slice(0, Math.max(0, free));
    for (const [i, f] of batch.entries()) {
      if (f.size > MAX_MB * 1024 * 1024) {
        errs.push(`${f.name}: plik jest za duży (max ${MAX_MB} MB).`);
        continue;
      }
      setProgress(`Wysyłanie ${i + 1}/${batch.length}: ${f.name}`);
      const fd = new FormData();
      fd.append("photo", f);
      const r = await actions.upload(carId, fd);
      if (!r.ok) errs.push(`${f.name}: ${r.error}`);
    }
    setProgress(null);
    setErrors(errs);
    router.refresh();
  }

  function persistOrder(next: typeof order) {
    setOrder(next);
    startTransition(async () => {
      const r = await actions.reorder(carId, next.map((p) => p.id));
      if (!r.ok) setErrors([r.error]);
      router.refresh();
    });
  }

  function move(i: number, d: -1 | 1) {
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    const next = order.slice();
    [next[i], next[j]] = [next[j], next[i]];
    persistOrder(next);
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setOver(true);
          }
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          setOver(false);
          void upload(Array.from(e.dataTransfer.files));
        }}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center text-sm",
          over ? "border-primary bg-primary/5" : "border-zinc-300 bg-white hover:bg-zinc-50",
        )}
        data-testid="photo-dropzone"
      >
        <Upload className="h-6 w-6 text-zinc-500" />
        <p>
          <strong>Przeciągnij zdjęcia tutaj</strong> albo kliknij, aby wybrać (JPG, PNG, WebP, HEIC; max {MAX_MB} MB, do {MAX} zdjęć)
        </p>
        <p className="text-xs text-zinc-500">
          {order.length}/{MAX} zdjęć
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT}
          className="hidden"
          data-testid="photo-input"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (files.length) void upload(files);
          }}
        />
      </div>
      {progress && <Alert variant="info">{progress}</Alert>}
      {errors.length > 0 && (
        <Alert variant="error" data-testid="photo-errors">
          {errors.map((e, i) => (
            <div key={i}>{e}</div>
          ))}
        </Alert>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" data-testid="photo-grid">
        {order.map((p, i) => (
          <li
            key={p.id}
            draggable
            onDragStart={() => (dragId.current = p.id)}
            onDragOver={(e) => {
              if (dragId.current) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              const from = order.findIndex((x) => x.id === dragId.current);
              dragId.current = null;
              if (from < 0 || from === i) return;
              const next = order.slice();
              const [m] = next.splice(from, 1);
              next.splice(i, 0, m);
              persistOrder(next);
            }}
            className={cn("group relative overflow-hidden rounded-lg border-2 bg-white", p.isMain ? "border-primary" : "border-zinc-200")}
            data-testid="photo-item"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={`Zdjęcie ${i + 1}`} className="aspect-[4/3] w-full object-cover" draggable={false} />
            {p.isMain && <span className="absolute left-1 top-1 rounded bg-primary px-1.5 py-0.5 text-xs text-white">główne</span>}
            <div className="flex items-center justify-between gap-1 p-1">
              <button type="button" className="rounded p-1 hover:bg-zinc-100 disabled:opacity-30 cursor-pointer" onClick={() => move(i, -1)} disabled={i === 0 || pending} aria-label="W lewo">
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                className="rounded p-1 hover:bg-zinc-100 disabled:opacity-30 cursor-pointer"
                disabled={p.isMain || pending}
                aria-label="Ustaw jako główne"
                title="Ustaw jako główne"
                onClick={() =>
                  startTransition(async () => {
                    const r = await actions.setMain(carId, p.id);
                    if (!r.ok) setErrors([r.error]);
                    router.refresh();
                  })
                }
              >
                <Star className={cn("h-4 w-4", p.isMain && "fill-primary text-primary")} />
              </button>
              <button
                type="button"
                className="rounded p-1 text-red-700 hover:bg-red-50 cursor-pointer"
                aria-label="Usuń zdjęcie"
                disabled={pending}
                onClick={() => {
                  if (!confirm("Usunąć to zdjęcie?")) return;
                  startTransition(async () => {
                    const r = await actions.remove(carId, p.id);
                    if (!r.ok) setErrors([r.error]);
                    router.refresh();
                  });
                }}
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button type="button" className="rounded p-1 hover:bg-zinc-100 disabled:opacity-30 cursor-pointer" onClick={() => move(i, 1)} disabled={i === order.length - 1 || pending} aria-label="W prawo">
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
