import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/server/auth/current";
import { safeNext } from "@/lib/safe-next";
import { RegisterForm } from "./register-form";

export const metadata = { title: "Rejestracja" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getCurrentUser()) redirect(safeNext(next));
  return (
    <div className="relative mx-auto max-w-lg px-4 py-10 sm:py-16">
      <div
        className="pointer-events-none absolute left-1/2 top-4 -z-10 h-64 w-64 -translate-x-1/2 rounded-full bg-orange-400/25 blur-3xl animate-glow"
        aria-hidden
      />
      <Card className="overflow-hidden animate-fade-up">
        <div className="h-1 bg-gradient-to-r from-orange-500 via-amber-400 to-orange-600" aria-hidden />
        <CardHeader>
          <CardTitle className="text-2xl">Załóż konto</CardTitle>
          <CardDescription>Bez potwierdzania e-maila — od razu możesz rezerwować i głosować.</CardDescription>
        </CardHeader>
        <CardContent>
          <RegisterForm next={safeNext(next)} />
          <p className="mt-4 text-center text-sm text-zinc-600">
            Masz już konto?{" "}
            <Link href={`/logowanie${next ? `?next=${encodeURIComponent(safeNext(next))}` : ""}`} className="font-semibold text-primary underline-offset-4 hover:underline">
              Zaloguj się
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
