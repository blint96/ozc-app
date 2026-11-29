import type { DomainErrorCode } from "@/domain/errors";
import { DomainError } from "@/domain/errors";

/** Jedno miejsce mapowania błędów domenowych na komunikaty PL (design/routes.md). */
const MESSAGES: Record<DomainErrorCode, string | ((d: Record<string, unknown>) => string)> = {
  Unauthorized: "Musisz się zalogować.",
  Forbidden: "Brak uprawnień do tej operacji.",
  NotFound: "Nie znaleziono.",
  ValidationFailed: "Popraw błędy w formularzu.",
  EmailTaken: "Konto z tym e-mailem już istnieje",
  NicknameTaken: "Ten nick jest już zajęty",
  NicknameForbidden: "Ten nick jest niedozwolony",
  WeakPassword: "Hasło jest zbyt popularne — wybierz inne",
  InvalidCredentials: "Nieprawidłowy e-mail lub hasło",
  RateLimited: (d) =>
    `Zbyt wiele prób. Spróbuj ponownie za ${Math.max(1, Math.ceil(Number(d.retryAfterSec ?? 60) / 60))} min.`,
  MustChangePassword: "Najpierw ustaw nowe hasło.",
  CannotRemoveOwnAdmin: "Nie możesz odebrać roli administratora samemu sobie.",
  SlugTaken: "Ten adres (slug) jest już zajęty",
  EventNotDeletable: "Usunąć można tylko szkic bez rezerwacji.",
  EventArchived: "Wydarzenie jest zarchiwizowane — tylko do odczytu.",
  WindowClosed: "Zapisy są zamknięte.",
  ReservationsLocked: "Organizator zablokował zmiany w rezerwacjach — skontaktuj się z organizatorem.",
  HouseFull: "Ktoś był szybszy — w tym domku nie ma już miejsc",
  HouseInactive: "Ten domek jest niedostępny do rezerwacji.",
  AlreadyReserved: "Masz już rezerwację na to wydarzenie.",
  NoReservation: "Nie masz aktywnej rezerwacji.",
  DeadlinePassed: "Zapisy są zakończone — anulowanie nie jest już możliwe. Skontaktuj się z organizatorem.",
  NotOwner: "To nie jest Twoja rezerwacja.",
  SameHouse: "Już jesteś w tym domku.",
  MinAboveCapacity: (d) => `Minimalna liczba osób nie może przekraczać liczby slotów${d.house ? ` (${d.house})` : ""}`,
  CapacityBelowTaken: (d) => `Zajęte ${d.taken} miejsca${d.house ? ` (${d.house})` : ""}`,
  HouseHasReservations: (d) =>
    `Domek ${d.house ?? ""} ma aktywne rezerwacje — najpierw je anuluj lub przenieś.`,
  DuplicateName: (d) => `Nazwa „${d.name ?? ""}” jest już użyta`,
  InvalidImage: "Nieprawidłowy plik — dozwolone są tylko obrazy (JPG, PNG, WebP, HEIC).",
  TooLarge: (d) => `Plik jest za duży (max ${d.maxMb ?? 15} MB).`,
  TooManyPhotos: (d) => `Za dużo zdjęć (max ${d.max ?? 10}).`,
  VotingClosed: "Głosowanie jest zamknięte.",
  CarNotInEvent: "To auto nie bierze udziału w tym wydarzeniu.",
  CategoryHasVotes: "Kategoria ma oddane głosy — potwierdź usunięcie.",
  CarHasVotes: "Auto ma oddane głosy — potwierdź usunięcie.",
  NoMap: "Najpierw wgraj mapę ośrodka.",
  SubmissionsClosed: "Zgłaszanie aut w tym wydarzeniu jest wyłączone.",
  AlreadySubmitted: "Masz już zgłoszone auto w tym wydarzeniu",
};

export function errorMessage(e: unknown): string {
  if (e instanceof DomainError) {
    const m = MESSAGES[e.code];
    return typeof m === "function" ? m(e.details ?? {}) : m;
  }
  return "Wystąpił nieoczekiwany błąd. Spróbuj ponownie.";
}
