import type { Event } from "@prisma/client";

type EventWindows = Pick<
  Event,
  | "status"
  | "reservationOpensAt"
  | "reservationClosesAt"
  | "reservationsLocked"
  | "votingOpensAt"
  | "votingClosesAt"
  | "votingManualOpen"
>;

/** REQ-EVT-005, REQ-RES-002: rezerwacje tylko gdy PUBLISHED i teraz ∈ okno zapisów (i brak blokady, REQ-RES-013). */
export function isReservationWindowOpen(e: EventWindows, now: Date): boolean {
  if (e.status !== "PUBLISHED") return false;
  if (e.reservationsLocked) return false;
  if (!e.reservationOpensAt) return false; // brak skonfigurowanego okna = zapisy zamknięte
  if (now < e.reservationOpensAt) return false;
  if (e.reservationClosesAt && now >= e.reservationClosesAt) return false;
  return true;
}

export type ReservationWindowState = "not-published" | "locked" | "not-configured" | "before" | "open" | "after";

export function reservationWindowState(e: EventWindows, now: Date): ReservationWindowState {
  if (e.status !== "PUBLISHED") return "not-published";
  if (e.reservationsLocked) return "locked";
  if (!e.reservationOpensAt) return "not-configured";
  if (now < e.reservationOpensAt) return "before";
  if (e.reservationClosesAt && now >= e.reservationClosesAt) return "after";
  return "open";
}

/** REQ-RES-005: uczestnik anuluje do zamknięcia zapisów (brak daty zamknięcia = bez limitu). */
export function canParticipantCancel(e: EventWindows, now: Date): boolean {
  if (e.status !== "PUBLISHED") return false; // ARCHIVED = tylko do odczytu (REQ-EVT-006)
  if (e.reservationsLocked) return false; // REQ-RES-013
  if (e.reservationClosesAt) return now < e.reservationClosesAt;
  return true;
}

/** REQ-VOTE-002: PUBLISHED i (przełącznik ON lub teraz ∈ okno głosowania). */
export function isVotingOpen(e: EventWindows, now: Date): boolean {
  if (e.status !== "PUBLISHED") return false;
  if (e.votingManualOpen) return true;
  if (!e.votingOpensAt) return false;
  if (now < e.votingOpensAt) return false;
  if (e.votingClosesAt && now >= e.votingClosesAt) return false;
  return true;
}
