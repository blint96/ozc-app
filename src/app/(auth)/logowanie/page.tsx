import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/server/auth/current";
import { safeNext } from "@/lib/safe-next";
import { LoginForm } from "./login-form";

export const metadata = { title: "Logowanie" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getCurrentUser()) redirect(safeNext(next));
  return (
    <div className="relative mx-auto max-w-md px-4 py-10 sm:py-16">
      <div
        className="pointer-events-none absolute left-1/2 top-4 -z-10 h-64 w-64 -translate-x-1/2 rounded-full bg-orange-400/25 blur-3xl animate-glow"
        aria-hidden
      />
      <Card className="overflow-hidden animate-fade-up">
        <div className="h-1 bg-gradient-to-r from-orange-500 via-amber-400 to-orange-600" aria-hidden />
        <CardHeader>
          <CardTitle className="text-2xl">Zaloguj się</CardTitle>
          <CardDescription>Nie pamiętasz hasła? Napisz do organizatora — ustawi Ci hasło tymczasowe.</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm next={safeNext(next)} />
          <p className="mt-4 text-center text-sm text-zinc-600">
            Nie masz konta?{" "}
            <Link href={`/rejestracja${next ? `?next=${encodeURIComponent(safeNext(next))}` : ""}`} className="font-semibold text-primary underline-offset-4 hover:underline">
              Załóż konto
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
