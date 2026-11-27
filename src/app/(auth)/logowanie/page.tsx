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
    <div className="mx-auto max-w-md px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle>Zaloguj się</CardTitle>
          <CardDescription>Nie pamiętasz hasła? Napisz do organizatora — ustawi Ci hasło tymczasowe.</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm next={safeNext(next)} />
          <p className="mt-4 text-center text-sm text-zinc-600">
            Nie masz konta?{" "}
            <Link href={`/rejestracja${next ? `?next=${encodeURIComponent(safeNext(next))}` : ""}`} className="text-primary underline">
              Załóż konto
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
