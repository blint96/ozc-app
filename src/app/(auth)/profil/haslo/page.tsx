import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth/current";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { PasswordForm } from "./password-form";

export const metadata = { title: "Zmiana hasła" };

export default async function PasswordPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/logowanie?next=/profil/haslo");
  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle>Zmiana hasła</CardTitle>
          <CardDescription>Po zmianie hasła pozostałe urządzenia zostaną wylogowane.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {user.mustChangePassword && (
            <Alert variant="warning" data-testid="must-change-password">
              Organizator ustawił Ci hasło tymczasowe. Ustaw własne hasło, aby korzystać z serwisu.
            </Alert>
          )}
          <PasswordForm forced={user.mustChangePassword} />
        </CardContent>
      </Card>
    </div>
  );
}
