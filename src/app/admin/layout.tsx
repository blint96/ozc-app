import Link from "next/link";
import { requireAdminPage } from "@/server/auth/current";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdminPage();
  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-center gap-2 text-sm print:hidden">
        <span className="rounded bg-zinc-900 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-white">Admin</span>
        <Link href="/admin" className="rounded-md px-2 py-1 hover:bg-zinc-100">
          Wydarzenia
        </Link>
        <Link href="/admin/uzytkownicy" className="rounded-md px-2 py-1 hover:bg-zinc-100">
          Użytkownicy
        </Link>
      </div>
      {children}
    </div>
  );
}
