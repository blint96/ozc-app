"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  ["", "Ustawienia"],
  ["/mapa", "Mapa i domki"],
  ["/rezerwacje", "Rezerwacje"],
  ["/auta", "Auta"],
  ["/kategorie", "Kategorie"],
  ["/glosowanie", "Głosowanie"],
] as const;

export function AdminEventTabs({ id }: { id: string }) {
  const path = usePathname();
  const base = `/admin/e/${id}`;
  return (
    <nav className="-mx-4 flex gap-1 overflow-x-auto border-b border-zinc-200 px-4">
      {TABS.map(([suffix, label]) => {
        const href = base + suffix;
        const active = suffix === "" ? path === base : path.startsWith(href);
        return (
          <Link
            key={suffix}
            href={href}
            className={cn(
              "whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium",
              active ? "border-primary text-primary" : "border-transparent text-zinc-600 hover:text-zinc-900",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
