import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { getCurrentUser } from "@/server/auth/current";
import { logoutAction } from "./(auth)/actions";
import { CarFront, LogOut, Settings, UserRound } from "lucide-react";

// Wszystkie strony zależą od sesji użytkownika — renderowanie dynamiczne (bez dostępu do bazy w czasie budowania).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "OZC — zlot motoryzacyjny", template: "%s · OZC" },
  description: "Zapisy na domki, galeria aut i głosowanie — zlot OZC",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b0b0f" };

const navItem =
  "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-zinc-300 transition-colors hover:bg-white/10 hover:text-white";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <html lang="pl">
      <body className="antialiased min-h-dvh flex flex-col">
        <header className="sticky top-0 z-40 border-b border-white/10 bg-ink/95 text-white backdrop-blur-xl backdrop-saturate-150 print:hidden">
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
            <Link href="/" className="group flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight">
              <span className="relative grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-orange-500 to-amber-500 shadow-[0_0_20px_-2px_rgb(249_115_22/0.7)] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105">
                <CarFront className="h-5 w-5 text-white" aria-hidden />
              </span>
              <span>
                OZC<span className="text-orange-500">.</span>
              </span>
            </Link>
            <nav className="ml-auto flex items-center gap-1 text-sm">
              {user?.role === "ADMIN" && (
                <Link href="/admin" className={navItem}>
                  <Settings className="h-4 w-4" aria-hidden />
                  <span className="hidden sm:inline">Panel admina</span>
                </Link>
              )}
              {user ? (
                <>
                  <Link href="/profil" className={navItem} data-testid="nav-profile">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-white/10 ring-1 ring-white/15">
                      <UserRound className="h-3.5 w-3.5" aria-hidden />
                    </span>
                    <span className="max-w-32 truncate">{user.nickname}</span>
                  </Link>
                  <form action={logoutAction}>
                    <button type="submit" className={`${navItem} cursor-pointer`} title="Wyloguj">
                      <LogOut className="h-4 w-4" aria-hidden />
                      <span className="hidden sm:inline">Wyloguj</span>
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/logowanie" className={navItem}>
                    Zaloguj
                  </Link>
                  <Link
                    href="/rejestracja"
                    className="ml-1 rounded-lg bg-gradient-to-b from-orange-500 to-orange-600 px-3.5 py-1.5 font-semibold text-white shadow-[0_0_24px_-6px_rgb(249_115_22/0.9)] transition hover:brightness-110"
                  >
                    Załóż konto
                  </Link>
                </>
              )}
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="mt-12 surface-ink print:hidden">
          <div className="checker h-2 text-white/10" aria-hidden />
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-xs text-zinc-400 sm:flex-row">
            <span className="flex items-center gap-2">
              <span className="font-display text-sm font-extrabold tracking-tight text-white">
                OZC<span className="text-orange-500">.</span>
              </span>
              system zapisów na zlot
            </span>
            <Link href="/regulamin" className="underline-offset-4 transition hover:text-white hover:underline">
              Regulamin i RODO
            </Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
