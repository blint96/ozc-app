# Otwarte pytania

## Rozstrzygnięte (2026-11-27, Q10: 2026-11-29)

| # | Pytanie | Decyzja | Zaktualizowane |
|---|---|---|---|
| Q1 | Miejsce czy cały domek? | **Sloty.** Domek ma N nierozróżnialnych slotów, rezerwuje się 1 slot. | 03, 04, data-model |
| Q2 | Rezerwacja dla znajomych bez konta? | **Nie.** 1 rezerwacja = 1 slot = 1 uczestnik. Osoby bez konta dodaje ręcznie admin. | 04, data-model |
| Q3 | Płatności? | **Ręcznie** — admin oznacza „opłacone”. | 04 |
| Q5 | Kto głosuje? | **Każdy zalogowany uczestnik**, rezerwacja niewymagana. | 06, data-model |
| Q6 | Ile głosów? | **1 głos na kategorię**, na dowolne auto (auta nie są przypisane do kategorii). | 05, 06, data-model |
| Q9 | Logowanie? | **E-mail (login) + hasło + nick**, bez potwierdzania e-maila. Reset hasła przez admina. | 01, 07, 08, constitution, data-model |
| Q7 | Czy uczestnicy widzą, kto jest w danym domku? | **Tak — po nicku** (zalogowani). Gość widzi tylko obłożenie. | 03, 04 |
| Q13 | Imię i nazwisko wymagane? | **Opcjonalne.** Wymagane tylko e-mail, nick, hasło. | 01, 04 |
| Q10 | Czy auta zgłaszają uczestnicy? | **Tak** — uczestnik zgłasza 1 auto na wydarzenie, admin akceptuje i może cofnąć akceptację. Edycja zaakceptowanego auta nie cofa akceptacji. Cofnięcie akceptacji nie kasuje głosów. Decyzja właściciela 2026-11-29. | 05, data-model, routes |
| Q12 | Domena / VPS? | **`czegokolwiek.pl`** (DNS i TLS przez Cloudflare) na istniejącym serwerze z k3s (`cli.cykfood.com`), namespace `ozc`. Decyzja właściciela 2026-11-27. | 08, tasks, constitution |

## Otwarte

| # | Pytanie | Domyślnie | Wpływa na |
|---|---|---|---|
| Q4 | Czy nieopłacona rezerwacja wygasa po X dniach? | Nie (admin anuluje ręcznie). | 04 |
| Q9b | Samodzielny reset hasła przez e-mail? | Nie w MVP — reset robi admin. Do włączenia, gdy będzie SMTP (REQ-AUTH-013). | 01 |
| Q11 | Ile domków i czy plan ośrodka istnieje jako obraz? | ~10–100 domków, plan jako zdjęcie/skan/rysunek. | 03 |
| Q14 | Czy wysyłamy jakiekolwiek e-maile (potwierdzenia rezerwacji)? | **Opcjonalne** — działają tylko gdy skonfigurowano SMTP; lokalnie podgląd w Mailpit. | 07 |

## Decyzje domyślne przyjęte w implementacji (2026-11-27)

Zgodnie z zasadą „nie rozstrzygaj po cichu” — poniższe zostały zaimplementowane według wartości domyślnych
z tabeli „Otwarte” albo jako drobne doprecyzowania. Do potwierdzenia przez właściciela produktu.

| # | Temat | Przyjęto | Gdzie |
|---|---|---|---|
| Q4 | Wygasanie nieopłaconych rezerwacji | **Nie wygasają**; admin anuluje ręcznie | `domain/reservations.ts` |
| Q9b | Samodzielny reset hasła | **Brak** (reset przez admina) | `/admin/uzytkownicy` |
| Q10 | Zgłaszanie aut | ~~**Tylko admin**~~ — rozstrzygnięte 2026-11-29 (zgłoszenia uczestników z akceptacją, REQ-CAR-008…014) | `/admin/e/[id]/auta` |
| Q14 | E-maile | **Opcjonalne** — tylko gdy `SMTP_HOST` ustawiony; lokalnie Mailpit | `server/mailer.ts` |
| D1 | Brak `reservationOpensAt` | Zapisy **zamknięte** („termin zostanie ogłoszony”) | `domain/events.ts` |
| D2 | ~~Brak `cancellationDeadline`~~ — pole usunięte (2026-11-27, decyzja właściciela) | Anulowanie możliwe **do końca okna zapisów** | `domain/events.ts` |
| D3 | Usunięcie konta | Konto **anonimizowane** (nie kasowane fizycznie), rezerwacje w minionych wydarzeniach zostają w historii; ostatni admin nie może usunąć konta | `domain/account.ts` |
| D4 | Ręczna rezerwacja admina | Dozwolona także w domku **nieaktywnym** (np. dla organizatorów), z kontrolą liczby slotów | `domain/reservations.ts` |
| D5 | Głos na auto ukryte | Odrzucany (jak auto spoza wydarzenia) | `domain/voting.ts` |
| D6 | Usunięcie domku | Usuwa też jego **anulowane** (historyczne) rezerwacje; aktywne blokują usunięcie | `domain/map.ts` |
| D7 | Eksport CSV | Separator `;` (polski Excel), tylko aktywne rezerwacje, komórki zaczynające się od `= + - @` poprzedzone `'` (ochrona przed formułami) | `lib/csv.ts` |
| D8 | ARCHIVED a akcje admina | „Całkowicie tylko do odczytu” obejmuje też admina (mapa, auta, kategorie, wyniki, notatki, płatności). Wyjątek: edycja ustawień/statusu wydarzenia (żeby móc je od-archiwizować) | `domain/guards.ts` |
| D9 | Głos tuż po zamknięciu | Brak blokady między sprawdzeniem okna a zapisem — głos może wejść w ułamku sekundy po zamknięciu. Akceptowalne przy tej skali | `domain/voting.ts` |
| D10 | Limit rejestracji 5/h na IP | Zgodnie ze specyfikacją — **uwaga:** na zlocie wiele osób może dzielić jedno IP (Wi-Fi ośrodka / NAT operatora). Rozważ podniesienie limitu | `server/rate-limit.ts` |
| D11 | Zdjęcia aut oczekujących na akceptację | Serwowane z `uploads` jak pozostałe (nieodgadywalne nazwy plików); niepubliczne są strony i listy, nie same pliki. Do potwierdzenia | `server/uploads.ts`, `Caddyfile` |
| D12 | Limit uploadu zdjęć auta przez uczestnika | **60 zdjęć / h na konto** (przetwarzanie sharp jest kosztowne; admin bez limitu). Do potwierdzenia | `server/rate-limit.ts` |
