import type { Db } from "@/server/db";
import { DomainError } from "./errors";

/** REQ-EVT-006: wydarzenie ARCHIVED jest całkowicie tylko do odczytu — także dla akcji admina (poza edycją ustawień/statusu). */
export async function assertEventWritable(db: Db, eventId: string) {
  const ev = await db.event.findUnique({ where: { id: eventId }, select: { status: true } });
  if (!ev) throw new DomainError("NotFound");
  if (ev.status === "ARCHIVED") throw new DomainError("EventArchived");
}
