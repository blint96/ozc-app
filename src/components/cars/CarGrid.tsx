"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export interface CarCard {
  id: string;
  name: string;
  startNumber: number | null;
  year: number | null;
  ownerName: string | null;
  thumb: string | null;
}

function norm(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l");
}

/** REQ-CAR-006: siatka miniatur + wyszukiwanie po nazwie / numerze. */
export function CarGrid({ slug, cars }: { slug: string; cars: CarCard[] }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const t = norm(q.trim().replace(/^#/, ""));
    if (!t) return cars;
    return cars.filter((c) => norm(c.name).includes(t) || (c.startNumber !== null && String(c.startNumber) === t) || norm(c.ownerName ?? "").includes(t));
  }, [cars, q]);
  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Szukaj po nazwie lub numerze" className="pl-9" aria-label="Szukaj auta" />
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" data-testid="car-grid">
        {list.map((c) => (
          <li key={c.id}>
            <Link href={`/e/${slug}/auta/${c.id}`} className="group block overflow-hidden rounded-2xl border border-zinc-900/[0.07] bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_48px_-20px_rgb(0_0_0/0.35)]" data-testid={`car-${c.name}`}>
              <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-zinc-100 to-zinc-200">
                {c.thumb && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.thumb} alt={c.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                )}
                {c.startNumber !== null && (
                  <span className="absolute left-2 top-2 rounded-lg bg-ink/80 px-2 py-0.5 font-display text-sm font-black italic text-white ring-1 ring-white/15 backdrop-blur">#{c.startNumber}</span>
                )}
              </div>
              <div className="p-3">
                <p className="line-clamp-2 font-display text-sm font-bold leading-tight tracking-tight transition-colors group-hover:text-primary">{c.name}</p>
                <p className="mt-0.5 text-xs text-zinc-500">{[c.year, c.ownerName].filter(Boolean).join(" · ")}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="text-zinc-500">Brak aut pasujących do wyszukiwania.</p>}
    </div>
  );
}
