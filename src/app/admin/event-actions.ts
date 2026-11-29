"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { requireAdmin } from "@/server/auth/current";
import { createEvent, deleteEvent, duplicateEvent, updateEvent, type EventData } from "@/domain/event-admin";
import { eventFormSchema, slugSchema } from "@/lib/validation";
import { fromLocalInput } from "@/lib/dates";
import { DomainError, isDomainError } from "@/domain/errors";
import { formBool, formStr, toActionError, type ActionResult } from "@/server/action";
import { z } from "zod";

function parseEventForm(fd: FormData): EventData {
  const raw = eventFormSchema.parse(Object.fromEntries(fd.entries()));
  const d = (v: string | undefined) => fromLocalInput(v);
  const startsAt = d(raw.startsAt);
  const endsAt = d(raw.endsAt);
  if (!startsAt || !endsAt) {
    throw new DomainError("ValidationFailed", {
      fieldErrors: { ...(!startsAt ? { startsAt: "Nieprawidłowa data" } : {}), ...(!endsAt ? { endsAt: "Nieprawidłowa data" } : {}) },
    });
  }
  return {
    name: raw.name,
    slug: raw.slug,
    description: raw.description ?? null,
    location: raw.location ?? null,
    terms: raw.terms ?? null,
    startsAt,
    endsAt,
    status: raw.status,
    reservationOpensAt: d(raw.reservationOpensAt),
    reservationClosesAt: d(raw.reservationClosesAt),
    votingOpensAt: d(raw.votingOpensAt),
    votingClosesAt: d(raw.votingClosesAt),
    carSubmissionsEnabled: formBool(fd, "carSubmissionsEnabled"), // REQ-CAR-013
  };
}

function withFieldErrors(e: unknown): ActionResult {
  if (isDomainError(e) && e.code === "ValidationFailed" && e.details?.fieldErrors) {
    return { ok: false, error: "Popraw błędy w formularzu.", fieldErrors: e.details.fieldErrors as Record<string, string> };
  }
  if (isDomainError(e) && e.code === "SlugTaken") {
    return { ok: false, error: "Popraw błędy w formularzu.", fieldErrors: { slug: "Ten adres (slug) jest już zajęty" } };
  }
  return toActionError(e);
}

export async function createEventAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let id: string;
  try {
    await requireAdmin();
    id = (await createEvent(db, parseEventForm(fd))).id;
  } catch (e) {
    return withFieldErrors(e);
  }
  redirect(`/admin/e/${id}`);
}

export async function updateEventAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const id = formStr(fd, "id");
    const ev = await updateEvent(db, id, parseEventForm(fd));
    revalidatePath("/", "layout");
    return { ok: true, message: `Zapisano „${ev.name}”.` };
  } catch (e) {
    return withFieldErrors(e);
  }
}

export async function deleteEventAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    await deleteEvent(db, formStr(fd, "id"));
  } catch (e) {
    return toActionError(e);
  }
  redirect("/admin");
}

export async function duplicateEventAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let id: string;
  try {
    await requireAdmin();
    const name = z.string().trim().min(2, { error: "Podaj nazwę" }).max(120).parse(formStr(fd, "name"));
    const slug = slugSchema.parse(formStr(fd, "slug"));
    id = (await duplicateEvent(db, formStr(fd, "sourceId"), { name, slug })).id;
  } catch (e) {
    return withFieldErrors(e);
  }
  redirect(`/admin/e/${id}`);
}
