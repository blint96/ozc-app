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
    <nav className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl border border-zinc-900/[0.07] bg-white/70 p-1 shadow-sm backdrop-blur [scrollbar-width:none]">
      {TABS.map(([suffix, label]) => {
        const href = base + suffix;
        const active = suffix === "" ? path === base : path.startsWith(href);
        return (
          <Link
            key={suffix}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-all duration-200",
              active ? "bg-ink text-white shadow-[0_4px_14px_-4px_rgb(0_0_0/0.45)]" : "text-zinc-600 hover:bg-zinc-900/5 hover:text-zinc-900",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
