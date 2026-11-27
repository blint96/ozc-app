import { db } from "@/server/db";
import { uploadUrl } from "@/server/uploads";
import { MapEditor, type EditorShape } from "@/components/map/MapEditor";
import type { Pt } from "@/components/map/types";
import { saveMapAction } from "./actions";
import { MapUploadForm } from "./upload-form";

export const metadata = { title: "Mapa i domki" };

export default async function AdminMapPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [map, houses, taken] = await Promise.all([
    db.siteMap.findUnique({ where: { eventId: id }, include: { pois: true } }),
    db.house.findMany({
      where: { eventId: id },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { photos: { orderBy: { sortOrder: "asc" } } },
    }),
    db.reservation.groupBy({ by: ["houseId"], where: { eventId: id, status: "CONFIRMED" }, _count: { _all: true } }),
  ]);
  const takenBy = new Map(taken.map((t) => [t.houseId, t._count._all]));
  const initial: EditorShape[] = [
    ...houses.map((h) => ({
      key: h.id,
      kind: "house" as const,
      id: h.id,
      name: h.name,
      capacity: h.capacity,
      minOccupancy: h.minOccupancy === null ? "" : String(h.minOccupancy),
      priceZl: h.pricePerSlot === null ? "" : String(h.pricePerSlot / 100),
      description: h.description ?? "",
      active: h.active,
      icon: "",
      points: h.shape as Pt[],
      taken: takenBy.get(h.id) ?? 0,
    })),
    ...(map?.pois ?? []).map((p) => ({
      key: p.id,
      kind: "poi" as const,
      id: p.id,
      name: p.label,
      capacity: 0,
      minOccupancy: "",
      priceZl: "",
      description: "",
      active: true,
      icon: p.icon ?? "",
      points: p.shape as Pt[],
      taken: 0,
    })),
  ];
  return (
    <div className="space-y-4">
      {!map ? (
        <div className="max-w-xl space-y-3">
          <h2 className="text-lg font-semibold">Plan ośrodka</h2>
          <p className="text-sm text-zinc-600">
            Wgraj obraz planu ośrodka (zdjęcie, skan lub rysunek; JPG/PNG/WebP/SVG, max 15 MB). Następnie narysujesz na nim domki.
          </p>
          <MapUploadForm eventId={id} />
        </div>
      ) : (
        <>
          <MapEditor
            eventId={id}
            image={{ url: uploadUrl(map.imagePath), width: map.width, height: map.height }}
            initial={initial}
            save={saveMapAction}
            housePhotos={Object.fromEntries(houses.map((h) => [h.id, h.photos.map((p) => ({ id: p.id, url: uploadUrl(p.path) }))]))}
          />
          <details className="max-w-xl rounded-lg border border-zinc-200 bg-white p-4">
            <summary className="cursor-pointer text-sm font-medium">Podmień obraz mapy (kształty zostają — współrzędne względne)</summary>
            <div className="mt-3">
              <MapUploadForm eventId={id} replace />
            </div>
          </details>
        </>
      )}
    </div>
  );
}
