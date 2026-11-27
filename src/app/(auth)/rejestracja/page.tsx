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
    <div className="mx-auto max-w-lg px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle>Załóż konto</CardTitle>
          <CardDescription>Bez potwierdzania e-maila — od razu możesz rezerwować i głosować.</CardDescription>
        </CardHeader>
        <CardContent>
          <RegisterForm next={safeNext(next)} />
          <p className="mt-4 text-center text-sm text-zinc-600">
            Masz już konto?{" "}
            <Link href={`/logowanie${next ? `?next=${encodeURIComponent(safeNext(next))}` : ""}`} className="text-primary underline">
              Zaloguj się
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
