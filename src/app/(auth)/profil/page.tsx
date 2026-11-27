import Link from "next/link";
import { db } from "@/server/db";
import { requireUserPage } from "@/server/auth/current";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { ProfileForm } from "./profile-form";
import { DeleteAccountForm } from "./delete-account-form";

export const metadata = { title: "Profil" };

export default async function ProfilePage() {
  const cu = await requireUserPage("/profil");
  const user = await db.user.findUniqueOrThrow({ where: { id: cu.id } });
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <h1 className="text-2xl font-bold">Twój profil</h1>
      <Card>
        <CardHeader>
          <CardTitle>Dane</CardTitle>
          <CardDescription>E-mail (login): {user.email}. Inni uczestnicy widzą wyłącznie Twój nick.</CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm user={user} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Hasło</CardTitle>
        </CardHeader>
        <CardContent>
          <Link href="/profil/haslo" className={buttonClass("outline")}>
            Zmień hasło
          </Link>
        </CardContent>
      </Card>
      <Card className="border-red-200">
        <CardHeader>
          <CardTitle>Usuń konto</CardTitle>
          <CardDescription>
            Rezerwacje w nadchodzących wydarzeniach zostaną anulowane, a Twoje głosy zanonimizowane. Tej operacji nie można cofnąć.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DeleteAccountForm />
        </CardContent>
      </Card>
    </div>
  );
}
