/**
 * Błędy domenowe. Kod mapowany na komunikat PL w src/lib/errors.ts.
 */
export type DomainErrorCode =
  | "Unauthorized"
  | "Forbidden"
  | "NotFound"
  | "ValidationFailed"
  | "EmailTaken"
  | "NicknameTaken"
  | "NicknameForbidden"
  | "WeakPassword"
  | "InvalidCredentials"
  | "RateLimited"
  | "MustChangePassword"
  | "CannotRemoveOwnAdmin"
  | "SlugTaken"
  | "EventNotDeletable"
  | "EventArchived"
  | "WindowClosed"
  | "ReservationsLocked"
  | "HouseFull"
  | "HouseInactive"
  | "AlreadyReserved"
  | "NoReservation"
  | "DeadlinePassed"
  | "NotOwner"
  | "SameHouse"
  | "CapacityBelowTaken"
  | "MinAboveCapacity"
  | "HouseHasReservations"
  | "DuplicateName"
  | "InvalidImage"
  | "TooLarge"
  | "TooManyPhotos"
  | "VotingClosed"
  | "CarNotInEvent"
  | "CategoryHasVotes"
  | "CarHasVotes"
  | "NoMap"
  | "SubmissionsClosed"
  | "AlreadySubmitted";

export class DomainError extends Error {
  constructor(
    public readonly code: DomainErrorCode,
    public readonly details?: Record<string, unknown>,
  ) {
    super(code);
    this.name = "DomainError";
  }
}

export function isDomainError(e: unknown): e is DomainError {
  return e instanceof DomainError;
}
