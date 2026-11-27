import { CarForm } from "../car-form";

export const metadata = { title: "Nowe auto" };

export default async function NewCarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="max-w-2xl">
      <h2 className="mb-4 text-lg font-semibold">Nowe auto</h2>
      <CarForm eventId={id} values={{ name: "", startNumber: "", ownerName: "", ownerNick: "", year: "", description: "", visible: true }} />
    </div>
  );
}
