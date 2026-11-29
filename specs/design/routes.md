# Strony, akcje serwera, API

**Status:** Done

## Strony publiczne / uczestnika

| Ścieżka | Opis | Dostęp | REQ |
|---|---|---|---|
| `/` | Lista opublikowanych wydarzeń / redirect do jedynego | wszyscy | EVT-004 |
| `/rejestracja` | E-mail, nick, hasło, regulamin (+ opcjonalne dane) | wszyscy | AUTH-001…004 |
| `/logowanie` | E-mail + hasło | wszyscy | AUTH-005, AUTH-010 |
| `/profil` | Edycja nicku i danych, wylogowanie, usunięcie konta | zalogowany | AUTH-006, AUTH-012 |
| `/profil/haslo` | Zmiana hasła (wymuszona po resecie przez admina) | zalogowany | AUTH-006, AUTH-007 |
| `/e/[slug]` | Strona wydarzenia: opis, daty, CTA „Wybierz domek” | wszyscy (nie DRAFT) | EVT-002 |
| `/e/[slug]/mapa` | Mapa + panel domku + przełącznik „lista” | wszyscy | MAP-020…025 |
| `/e/[slug]/mapa?house=ID` | Mapa z otwartym domkiem (deep link, powrót po logowaniu) | wszyscy | MAP-022 |
| `/e/[slug]/moja-rezerwacja` | Szczegóły, anuluj, zmień domek | zalogowany | RES-005, RES-006 |
| `/e/[slug]/auta` | Galeria aut, wyszukiwanie | wszyscy | CAR-006 |
| `/e/[slug]/auta/[carId]` | Auto: zdjęcia, opis, głosowanie z poziomu auta | wszyscy | CAR-006, VOTE-009 |
| `/e/[slug]/moje-auto` | Moje zgłoszone auto: status, edycja danych i zdjęć; formularz zgłoszenia, gdy brak auta | zalogowany | CAR-008, CAR-010 |
| `/e/[slug]/glosowanie` | Kategorie + wybór aut | zalogowany | VOTE-003 |
| `/e/[slug]/wyniki` | Podium (gdy opublikowane) | wszyscy | VOTE-007 |

## Panel admina (`/admin`)

| Ścieżka | Opis | REQ |
|---|---|---|
| `/admin` | Lista wydarzeń, „Nowe”, „Duplikuj” | EVT-001, EVT-007 |
| `/admin/e/[id]` | Ustawienia wydarzenia (dane, okna czasowe, status, opcje) | EVT-001…008 |
| `/admin/e/[id]/mapa` | Upload planu + edytor kształtów + tabela domków | MAP-001…009 |
| `/admin/e/[id]/rezerwacje` | Tabela, filtry, akcje (anuluj/przenieś/opłacone), eksport CSV, dodaj ręcznie | RES-007…011 |
| `/admin/e/[id]/auta` | Lista aut (zakładka „Do akceptacji” z licznikiem), akceptacja / cofnięcie akceptacji, formularz z uploadem zdjęć, QR | CAR-001…007, CAR-011, CAR-012, VOTE-009 |
| `/admin/e/[id]/kategorie` | CRUD kategorii, sortowanie | VOTE-001 |
| `/admin/e/[id]/glosowanie` | Otwórz/zamknij, wyniki na żywo, publikacja | VOTE-002, 006, 007, 008 |
| `/admin/e/[id]/wiadomosci` | Wysyłka zbiorcza | ADM-005 |
| `/admin/uzytkownicy` | Lista (nick, e-mail, rezerwacje), nadawanie roli admin, reset hasła (hasło tymczasowe) | AUTH-007, AUTH-008 |

## Server Actions (domena)

| Akcja | Wejście (Zod) | Błędy domenowe |
|---|---|---|
| `register` | email, nickname, password, acceptTerms, firstName?, lastName?, phone? | `EmailTaken`, `NicknameTaken`, `WeakPassword`, `RateLimited` |
| `login` | email, password | `InvalidCredentials`, `RateLimited` |
| `changePassword` | currentPassword?, newPassword | `InvalidCredentials`, `WeakPassword` |
| `admin.resetPassword` | userId → zwraca hasło tymczasowe (pokazane raz) | — |
| `reserve` | eventId, houseId, notes?, acceptTerms | `WindowClosed`, `HouseFull`, `HouseInactive`, `AlreadyReserved` |
| `cancelReservation` | reservationId | `DeadlinePassed`, `NotOwner` |
| `changeHouse` | reservationId, newHouseId | `HouseFull`, `WindowClosed` |
| `castVote` | categoryId, carId | `VotingClosed`, `CarNotInEvent` |
| `submitCar` | eventId, name, year?, description? | `SubmissionsClosed`, `AlreadySubmitted`, `EventReadOnly` |
| `updateMyCar` / zdjęcia (upload, usuń, kolejność, główne) | carId, … | `Forbidden`, `TooManyPhotos`, `InvalidImage` |
| `deleteMyCar` | carId | `Forbidden`, `CarHasVotes` |
| `admin.approveCar` | carId | `NotFound`, `EventReadOnly` |
| `admin.revokeCarApproval` | carId, reason? | `NotFound`, `EventReadOnly` |
| `admin.saveMapShapes` | eventId, houses[], pois[] | `CapacityBelowTaken`, `HouseHasReservations`, `DuplicateName` |
| `admin.createManualReservation` | houseId, contactName, contactInfo? | `HouseFull` |
| `admin.moveReservation` | reservationId, houseId | `HouseFull` |
| `admin.setPayment` | reservationId, status | — |
| `admin.duplicateEvent` | sourceEventId, name, slug | `SlugTaken` |
| `admin.upsertCar` / `uploadCarPhotos` / `reorderCarPhotos` | … | `InvalidImage`, `TooLarge` |
| `admin.setVotingOpen` / `publishResults` | eventId, bool | — |

Błędy domenowe mapowane na komunikaty PL w jednym miejscu (`lib/errors.ts`).

## Route handlers (JSON)

| Endpoint | Opis | Cache |
|---|---|---|
| `GET /api/health` | `{ok, db}` | brak |
| `GET /api/events/[slug]/occupancy` | `{[houseId]: {taken, capacity, mine?}}` | 5 s (bez `mine` dla gości) |
| `GET /admin/e/[id]/rezerwacje/export.csv` | Eksport CSV | brak, tylko admin |
| `GET /admin/e/[id]/auta/[carId]/qr.png` | Kod QR do auta | długi |
