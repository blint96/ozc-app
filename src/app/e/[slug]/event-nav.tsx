"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function EventNav({ slug, name }: { slug: string; name: string }) {
  const path = usePathname();
  const base = `/e/${slug}`;
  const items = [
    [base, "Start"],
    [`${base}/mapa`, "Domki"],
    [`${base}/moja-rezerwacja`, "Moja rezerwacja"],
    [`${base}/auta`, "Auta"],
    [`${base}/glosowanie`, "Głosowanie"],
    [`${base}/wyniki`, "Wyniki"],
  ] as const;
  return (
    <div className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4">
        <span className="mr-2 hidden whitespace-nowrap py-2 text-sm font-semibold md:inline">{name}</span>
        {items.map(([href, label]) => {
          const active = href === base ? path === base : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "whitespace-nowrap border-b-2 px-3 py-2.5 text-sm",
                active ? "border-primary font-medium text-primary" : "border-transparent text-zinc-600 hover:text-zinc-900",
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
