import type { User } from "@prisma/client";
import { DomainError } from "./errors";
import { isReservationWindowOpen, isVotingOpen } from "./events";
import type { Event } from "@prisma/client";

export type CurrentUser = Pick<User, "id" | "role" | "nickname" | "email" | "mustChangePassword">;

/** REQ-AUTH-009 / constitution §3.3: autoryzacja po stronie serwera. */
export function requireUserPolicy(user: CurrentUser | null): CurrentUser {
  if (!user) throw new DomainError("Unauthorized");
  if (user.mustChangePassword) throw new DomainError("MustChangePassword");
  return user;
}

export function requireAdminPolicy(user: CurrentUser | null): CurrentUser {
  const u = requireUserPolicy(user);
  if (u.role !== "ADMIN") throw new DomainError("Forbidden");
  return u;
}

export function isAdmin(user: CurrentUser | null | undefined): boolean {
  return user?.role === "ADMIN";
}

export function canReserve(user: CurrentUser | null, event: Event, now: Date): boolean {
  return !!user && !user.mustChangePassword && isReservationWindowOpen(event, now);
}

export function canVote(user: CurrentUser | null, event: Event, now: Date): boolean {
  return !!user && !user.mustChangePassword && isVotingOpen(event, now);
}

/** REQ-EVT-003: DRAFT widoczny tylko dla admina. */
export function canViewEvent(user: CurrentUser | null, event: Pick<Event, "status">): boolean {
  return event.status !== "DRAFT" || isAdmin(user);
}
