"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function EventNav({ slug, name, showMyCar }: { slug: string; name: string; showMyCar: boolean }) {
  const path = usePathname();
  const base = `/e/${slug}`;
  const items = [
    [base, "Start"],
    [`${base}/mapa`, "Domki"],
    [`${base}/moja-rezerwacja`, "Moja rezerwacja"],
    [`${base}/auta`, "Auta"],
    ...(showMyCar ? ([[`${base}/moje-auto`, "Moje auto"]] as const) : []),
    [`${base}/glosowanie`, "Głosowanie"],
    [`${base}/wyniki`, "Wyniki"],
  ];
  return (
    <div className="sticky top-14 z-30 border-b border-zinc-900/[0.06] bg-white/75 backdrop-blur-xl backdrop-saturate-150 print:hidden">
      <div className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2 [scrollbar-width:none]">
        <span className="mr-3 hidden max-w-56 truncate whitespace-nowrap font-display text-sm font-bold tracking-tight md:inline">{name}</span>
        {items.map(([href, label]) => {
          const active = href === base ? path === base : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition-all duration-200",
                active
                  ? "bg-ink text-white shadow-[0_4px_14px_-4px_rgb(0_0_0/0.45)]"
                  : "text-zinc-600 hover:bg-zinc-900/5 hover:text-zinc-900",
              )}
            >
              {label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
