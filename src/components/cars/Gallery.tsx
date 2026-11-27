"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** REQ-CAR-006: galeria z lightboxem; swipe na telefonie, strzałki na klawiaturze. */
export function Gallery({ name, photos }: { name: string; photos: { thumb: string; full: string; width: number; height: number }[] }) {
  const [idx, setIdx] = useState(0);
  const [open, setOpen] = useState(false);
  const touch = useRef<number | null>(null);
  const n = photos.length;
  const go = useCallback((d: number) => setIdx((i) => (i + d + n) % n), [n]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, go]);

  if (!n) return <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-zinc-100 text-zinc-400">Brak zdjęć</div>;

  const swipe = {
    onTouchStart: (e: React.TouchEvent) => (touch.current = e.touches[0].clientX),
    onTouchEnd: (e: React.TouchEvent) => {
      if (touch.current === null) return;
      const dx = e.changedTouches[0].clientX - touch.current;
      touch.current = null;
      if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
    },
  };

  return (
    <div className="space-y-2">
      <button type="button" className="relative block w-full overflow-hidden rounded-xl bg-zinc-900 cursor-zoom-in" onClick={() => setOpen(true)} {...swipe} data-testid="gallery-main">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photos[idx].full} alt={`${name} — zdjęcie ${idx + 1} z ${n}`} className="aspect-[4/3] w-full object-contain" />
        {n > 1 && <span className="absolute bottom-2 right-2 rounded bg-black/60 px-2 py-0.5 text-xs text-white">{idx + 1}/{n}</span>}
      </button>
      {n > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {photos.map((p, i) => (
            <button key={p.thumb} type="button" onClick={() => setIdx(i)} className={cn("h-16 w-20 shrink-0 overflow-hidden rounded-md border-2 cursor-pointer", i === idx ? "border-primary" : "border-transparent")} aria-label={`Zdjęcie ${i + 1}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.thumb} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/95" role="dialog" aria-modal="true" aria-label={`${name} — galeria`} data-testid="lightbox" {...swipe}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photos[idx].full} alt={`${name} — zdjęcie ${idx + 1} z ${n}`} className="max-h-full max-w-full object-contain" />
          <button type="button" onClick={() => setOpen(false)} className="absolute right-3 top-3 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 cursor-pointer" aria-label="Zamknij">
            <X className="h-6 w-6" />
          </button>
          {n > 1 && (
            <>
              <button type="button" onClick={() => go(-1)} className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 cursor-pointer" aria-label="Poprzednie">
                <ChevronLeft className="h-7 w-7" />
              </button>
              <button type="button" onClick={() => go(1)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 cursor-pointer" aria-label="Następne">
                <ChevronRight className="h-7 w-7" />
              </button>
              <span className="absolute bottom-4 left-1/2 -translate-x-1/2 text-sm text-white/80">
                {idx + 1} / {n}
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
