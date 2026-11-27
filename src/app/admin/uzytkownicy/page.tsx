import { db } from "@/server/db";
import { requireAdminPage } from "@/server/auth/current";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { UserRowActions } from "./user-row-actions";

export const metadata = { title: "Użytkownicy" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireAdminPage();
  const { q } = await searchParams;
  const query = q?.trim();
  const users = await db.user.findMany({
    where: {
      deletedAt: null,
      ...(query
        ? {
            OR: [
              { nickname: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
              { lastName: { contains: query, mode: "insensitive" } },
              { firstName: { contains: query, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ role: "asc" }, { nickname: "asc" }],
    include: { _count: { select: { reservations: { where: { status: "CONFIRMED" } } } } },
    take: 500,
  });
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Użytkownicy</h1>
      <form className="mb-4 flex max-w-md gap-2">
        <Input name="q" defaultValue={query} placeholder="Szukaj: nick, e-mail, nazwisko" />
        <Button type="submit" variant="outline">
          Szukaj
        </Button>
      </form>
      <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-left text-zinc-600">
            <tr>
              <th className="p-3">Nick</th>
              <th className="p-3">E-mail</th>
              <th className="p-3">Imię i nazwisko</th>
              <th className="p-3">Telefon</th>
              <th className="p-3">Rezerwacje</th>
              <th className="p-3 text-right">Akcje</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t border-zinc-100 align-top" data-testid={`user-row-${u.nickname}`}>
                <td className="p-3 font-medium">
                  {u.nickname} {u.role === "ADMIN" && <Badge variant="primary">admin</Badge>}{" "}
                  {u.mustChangePassword && <Badge variant="yellow">hasło tymczasowe</Badge>}
                </td>
                <td className="p-3">{u.email}</td>
                <td className="p-3">{[u.firstName, u.lastName].filter(Boolean).join(" ") || "—"}</td>
                <td className="p-3">{u.phone ?? "—"}</td>
                <td className="p-3">{u._count.reservations}</td>
                <td className="p-3">
                  <UserRowActions userId={u.id} role={u.role} isSelf={u.id === me.id} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
