import { describe, expect, test } from "vitest";
import { canParticipantCancel, isReservationWindowOpen, isVotingOpen, reservationWindowState } from "@/domain/events";
import { canViewEvent } from "@/domain/policies";
import { fromLocalInput, toLocalInput, formatDateTime } from "@/lib/dates";

const base = {
  status: "PUBLISHED" as const,
  reservationOpensAt: new Date("2026-03-01T19:00:00Z"),
  reservationClosesAt: new Date("2026-05-01T19:00:00Z"),
  votingOpensAt: new Date("2026-06-13T10:00:00Z"),
  votingClosesAt: new Date("2026-06-14T10:00:00Z"),
  votingManualOpen: false,
  reservationsLocked: false,
};

describe("okna czasowe", () => {
  test("REQ-EVT-005: rezerwacje tylko w oknie zapisów i dla PUBLISHED", () => {
    expect(isReservationWindowOpen(base, new Date("2026-02-28T00:00:00Z"))).toBe(false);
    expect(reservationWindowState(base, new Date("2026-02-28T00:00:00Z"))).toBe("before");
    expect(isReservationWindowOpen(base, new Date("2026-03-02T00:00:00Z"))).toBe(true);
    expect(isReservationWindowOpen(base, new Date("2026-05-02T00:00:00Z"))).toBe(false);
    expect(isReservationWindowOpen({ ...base, status: "DRAFT" }, new Date("2026-03-02T00:00:00Z"))).toBe(false);
  });

  test("AC-EVT-004 / REQ-EVT-006: ARCHIVED tylko do odczytu", () => {
    const now = new Date("2026-03-02T00:00:00Z");
    const archived = { ...base, status: "ARCHIVED" as const, votingManualOpen: true };
    expect(isReservationWindowOpen(archived, now)).toBe(false);
    expect(canParticipantCancel(archived, now)).toBe(false);
    expect(isVotingOpen(archived, now)).toBe(false);
  });

  test("REQ-VOTE-002: głosowanie = przełącznik lub okno", () => {
    expect(isVotingOpen(base, new Date("2026-06-13T12:00:00Z"))).toBe(true);
    expect(isVotingOpen(base, new Date("2026-06-15T12:00:00Z"))).toBe(false);
    expect(isVotingOpen({ ...base, votingManualOpen: true }, new Date("2026-01-01T00:00:00Z"))).toBe(true);
  });

  test("REQ-RES-005: anulowanie do zamknięcia zapisów", () => {
    expect(canParticipantCancel(base, new Date("2026-04-30T00:00:00Z"))).toBe(true);
    expect(canParticipantCancel(base, new Date("2026-05-02T00:00:00Z"))).toBe(false);
    expect(canParticipantCancel({ ...base, reservationClosesAt: null }, new Date("2027-01-01T00:00:00Z"))).toBe(true);
  });

  test("REQ-RES-013: blokada admina zamyka zapisy i anulowanie mimo otwartych okien", () => {
    const locked = { ...base, reservationsLocked: true };
    const now = new Date("2026-03-02T00:00:00Z");
    expect(isReservationWindowOpen(base, now)).toBe(true);
    expect(isReservationWindowOpen(locked, now)).toBe(false);
    expect(reservationWindowState(locked, now)).toBe("locked");
    expect(canParticipantCancel(locked, now)).toBe(false);
    expect(reservationWindowState({ ...locked, status: "DRAFT" }, now)).toBe("not-published");
  });

  test("AC-EVT-001 / REQ-EVT-003: DRAFT widoczny tylko dla admina", () => {
    const admin = { id: "a", role: "ADMIN" as const, nickname: "a", email: "a", mustChangePassword: false };
    const user = { ...admin, role: "PARTICIPANT" as const };
    expect(canViewEvent(null, { status: "DRAFT" })).toBe(false);
    expect(canViewEvent(user, { status: "DRAFT" })).toBe(false);
    expect(canViewEvent(admin, { status: "DRAFT" })).toBe(true);
    expect(canViewEvent(null, { status: "PUBLISHED" })).toBe(true);
  });

  test("REQ-EVT-008: daty w strefie Europe/Warsaw, przechowywane w UTC", () => {
    const d = fromLocalInput("2026-03-01T20:00")!;
    expect(d.toISOString()).toBe("2026-03-01T19:00:00.000Z"); // CET = UTC+1
    const summer = fromLocalInput("2026-07-01T20:00")!;
    expect(summer.toISOString()).toBe("2026-07-01T18:00:00.000Z"); // CEST = UTC+2
    expect(toLocalInput(d)).toBe("2026-03-01T20:00");
    expect(formatDateTime(d)).toBe("1 marca 2026, 20:00");
  });
});
