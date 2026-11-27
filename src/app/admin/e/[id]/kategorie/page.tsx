import { db } from "@/server/db";
import { CategoryRow } from "./category-forms";

export const metadata = { title: "Kategorie" };

/** REQ-VOTE-001 */
export default async function CategoriesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cats = await db.votingCategory.findMany({
    where: { eventId: id },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { votes: true } } },
  });
  const nextOrder = cats.reduce((m, c) => Math.max(m, c.sortOrder), -1) + 1;
  return (
    <div className="max-w-4xl space-y-3">
      <p className="text-sm text-zinc-600">W każdej kategorii uczestnik oddaje 1 głos na dowolne auto. Kolejność: rosnąco wg pola „kolejność”.</p>
      {cats.map((c) => (
        <CategoryRow key={c.id} eventId={id} c={{ id: c.id, name: c.name, description: c.description ?? "", icon: c.icon ?? "", sortOrder: c.sortOrder, votes: c._count.votes }} />
      ))}
      <h2 className="pt-4 font-semibold">Nowa kategoria</h2>
      <CategoryRow key={`new-${nextOrder}`} eventId={id} c={{ name: "", description: "", icon: "", sortOrder: nextOrder }} />
    </div>
  );
}
