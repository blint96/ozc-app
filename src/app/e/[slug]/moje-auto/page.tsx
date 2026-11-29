import Link from "next/link";
import { db } from "@/server/db";
import { getVisibleEvent } from "@/server/queries";
import { requireUserPage } from "@/server/auth/current";
import { uploadUrl } from "@/server/uploads";
import { findMyCar, isCarPublic } from "@/domain/cars";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { buttonClass } from "@/components/ui/button";
import { CarApprovalBadge } from "@/components/cars/CarApprovalBadge";
import { MyCarForm } from "@/components/cars/MyCarForm";
import { PhotoManager } from "@/components/cars/PhotoManager";
import {
  deleteMyCarPhotoAction,
  reorderMyCarPhotosAction,
  setMainMyCarPhotoAction,
  submitCarAction,
  updateMyCarAction,
  uploadMyCarPhotoAction,
} from "../my-car-actions";
import { DeleteMyCarForm } from "./delete-my-car";

export const metadata = { title: "Moje auto" };

/** REQ-CAR-008, REQ-CAR-010: zgłoszenie i zarządzanie własnym autem. */
export default async function MyCarPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ nowe?: string; usunieto?: string }>;
}) {
  const { slug } = await params;
  const { nowe, usunieto } = await searchParams;
  const { event } = await getVisibleEvent(slug);
  const user = await requireUserPage(`/e/${slug}/moje-auto`);
  const car = await findMyCar(db, event.id, user.id);
  const archived = event.status === "ARCHIVED";

  if (!car) {
    const canSubmit = event.status === "PUBLISHED" && event.carSubmissionsEnabled;
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-8">
        <h1 className="text-2xl font-bold">Moje auto</h1>
        {usunieto && (
          <Alert variant="success" data-testid="form-success">
            Auto zostało usunięte.
          </Alert>
        )}
        {canSubmit ? (
          <Card className="space-y-4 p-5">
            <p className="text-sm text-zinc-600">
              Zgłoś swoje auto na {event.name}. Po zapisaniu dodasz zdjęcia. Auto pojawi się w galerii i głosowaniu po
              akceptacji przez organizatora. Możesz zgłosić jedno auto.
            </p>
            <MyCarForm
              action={submitCarAction}
              values={{ eventId: event.id, name: "", year: "", description: "" }}
              submitLabel="Zgłoś auto i dodaj zdjęcia"
            />
          </Card>
        ) : (
          <Card className="p-6 text-center text-zinc-600" data-testid="submissions-closed">
            Zgłaszanie aut w tym wydarzeniu jest wyłączone.
          </Card>
        )}
      </div>
    );
  }

  const status = car.approval;
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold">Moje auto</h1>
        <span data-testid="my-car-status">
          <CarApprovalBadge approval={status} />
        </span>
      </div>
      {nowe && <Alert variant="success">Zgłoszono auto. Teraz dodaj zdjęcia.</Alert>}
      {status === "PENDING" && (
        <Alert variant="info">
          Auto czeka na akceptację organizatora — do tego czasu nie jest widoczne w galerii ani w głosowaniu.
        </Alert>
      )}
      {status === "REVOKED" && (
        <Alert variant="warning" data-testid="revoke-reason">
          Organizator cofnął akceptację — auto nie jest widoczne w galerii ani w głosowaniu.
          {car.revokeReason && (
            <>
              {" "}
              Powód: <strong>{car.revokeReason}</strong>
            </>
          )}
        </Alert>
      )}
      {status === "APPROVED" &&
        (isCarPublic(car) ? (
          <Alert variant="success">
            Auto jest widoczne w galerii.{" "}
            <Link href={`/e/${slug}/auta/${car.id}`} className="font-semibold underline">
              Zobacz stronę auta
            </Link>
          </Alert>
        ) : (
          <Alert variant="info">Auto jest zaakceptowane, ale organizator tymczasowo je ukrył.</Alert>
        ))}
      {archived ? (
        <Alert variant="info">Wydarzenie zarchiwizowane — auta nie można już edytować.</Alert>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Zdjęcia</h2>
            <PhotoManager
              carId={car.id}
              photos={car.photos.map((p) => ({ id: p.id, url: uploadUrl(p.thumbPath), isMain: p.isMain }))}
              actions={{
                upload: uploadMyCarPhotoAction,
                reorder: reorderMyCarPhotosAction,
                setMain: setMainMyCarPhotoAction,
                remove: deleteMyCarPhotoAction,
              }}
            />
          </section>
          <Card className="space-y-3 p-5">
            <h2 className="text-lg font-semibold">Dane auta</h2>
            <MyCarForm
              action={updateMyCarAction}
              values={{
                eventId: event.id,
                carId: car.id,
                name: car.name,
                year: car.year?.toString() ?? "",
                description: car.description ?? "",
              }}
              submitLabel="Zapisz zmiany"
            />
          </Card>
          <Card className="space-y-2 p-5">
            <h2 className="font-semibold">Usuń auto</h2>
            {car._count.votes > 0 ? (
              <p className="text-sm text-zinc-600">Na auto oddano już głosy — usunąć je może tylko organizator.</p>
            ) : (
              <DeleteMyCarForm carId={car.id} />
            )}
          </Card>
        </>
      )}
      <p>
        <Link href={`/e/${slug}/auta`} className={buttonClass("outline")}>
          Galeria aut
        </Link>
      </p>
    </div>
  );
}
