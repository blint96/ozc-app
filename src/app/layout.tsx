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

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#c2410c" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <html lang="pl">
      <body className="antialiased min-h-dvh flex flex-col">
        <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/90 backdrop-blur print:hidden">
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
            <Link href="/" className="flex items-center gap-2 font-bold text-lg">
              <CarFront className="h-6 w-6 text-primary" aria-hidden />
              OZC
            </Link>
            <nav className="ml-auto flex items-center gap-1 text-sm">
              {user?.role === "ADMIN" && (
                <Link href="/admin" className="flex items-center gap-1 rounded-md px-2 py-1.5 hover:bg-zinc-100">
                  <Settings className="h-4 w-4" aria-hidden />
                  <span className="hidden sm:inline">Panel admina</span>
                </Link>
              )}
              {user ? (
                <>
                  <Link
                    href="/profil"
                    className="flex items-center gap-1 rounded-md px-2 py-1.5 hover:bg-zinc-100"
                    data-testid="nav-profile"
                  >
                    <UserRound className="h-4 w-4" aria-hidden />
                    <span className="max-w-32 truncate">{user.nickname}</span>
                  </Link>
                  <form action={logoutAction}>
                    <button
                      type="submit"
                      className="flex items-center gap-1 rounded-md px-2 py-1.5 hover:bg-zinc-100 cursor-pointer"
                      title="Wyloguj"
                    >
                      <LogOut className="h-4 w-4" aria-hidden />
                      <span className="hidden sm:inline">Wyloguj</span>
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/logowanie" className="rounded-md px-3 py-1.5 hover:bg-zinc-100">
                    Zaloguj
                  </Link>
                  <Link href="/rejestracja" className="rounded-md bg-primary px-3 py-1.5 text-white hover:bg-primary/90">
                    Załóż konto
                  </Link>
                </>
              )}
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-zinc-200 py-6 text-center text-xs text-zinc-500 print:hidden">
          OZC — system zapisów na zlot · <Link href="/regulamin" className="underline">Regulamin i RODO</Link>
        </footer>
      </body>
    </html>
  );
}
