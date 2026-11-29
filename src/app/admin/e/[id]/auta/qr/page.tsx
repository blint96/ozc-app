import { db } from "@/server/db";
import { publicCarWhere } from "@/domain/cars";
import { PrintButton } from "./print-button";

export const metadata = { title: "Kody QR aut" };

/** REQ-VOTE-009: arkusz kodów QR do wydruku (karteczki za szybę). */
export default async function QrSheet({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cars = await db.car.findMany({ where: { eventId: id, ...publicCarWhere }, orderBy: [{ sortOrder: "asc" }, { startNumber: "asc" }] });
  return (
    <div>
      <div className="mb-4 flex items-center justify-between print:hidden">
        <p className="text-sm text-zinc-600">Każdy kod prowadzi na stronę auta z przyciskami głosowania.</p>
        <PrintButton />
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 print:grid-cols-3">
        {cars.map((c) => (
          <div key={c.id} className="break-inside-avoid rounded-lg border border-zinc-300 bg-white p-3 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/admin/e/${id}/auta/${c.id}/qr.png`} alt={`Kod QR: ${c.name}`} className="mx-auto aspect-square w-full max-w-48" />
            <p className="mt-2 font-semibold">
              {c.startNumber !== null && `#${c.startNumber} `}
              {c.name}
            </p>
            <p className="text-xs text-zinc-500">Zeskanuj i zagłosuj!</p>
          </div>
        ))}
      </div>
    </div>
  );
}
