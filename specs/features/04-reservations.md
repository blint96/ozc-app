# 04 — Rezerwacja miejsc (slotów)

**Status:** Done (MUST + SHOULD; wymagania COULD w backlogu M7) · **Obszar:** `RES`

## Model
- Domek ma **N slotów** (pojemność). Sloty są **nierozróżnialne** — nie wybiera się konkretnego łóżka.
- **Rezerwacja = 1 slot = 1 uczestnik (właściciel konta).** Brak rezerwowania dla znajomych —
  każdy rezerwuje sam za siebie (wyjątek: ręczna rezerwacja admina, REQ-RES-010).
- Statusy: `CONFIRMED` → `CANCELLED`. Płatność: `UNPAID` / `PAID` — **oznaczana ręcznie przez admina**, brak płatności online.
- Admin może wpisać **kwotę wpłaty** (`paidAmount`, grosze). Należność = cena slotu domku (`pricePerSlot`), liczona na bieżąco
  (przeniesienie do droższego domku może więc wywołać niedopłatę).

## User stories
- Jako uczestnik chcę zająć wolny slot w wybranym domku.
- Jako uczestnik chcę widzieć i anulować swoją rezerwację albo przenieść się do innego domku.
- Jako admin chcę widzieć, kto jest w którym domku, przenosić ludzi, oznaczać wpłaty i eksportować listę.

## Wymagania

| ID | Prio | Wymaganie |
|---|---|---|
| REQ-RES-001 | MUST | Zalogowany uczestnik rezerwuje 1 slot w domku (w domku widnieje odtąd jego nick): opcjonalne uwagi (np. „przyjadę w piątek w nocy”), akceptacja regulaminu wydarzenia. |
| REQ-RES-002 | MUST | Rezerwacja możliwa tylko w oknie zapisów, dla wydarzenia `PUBLISHED`, dla aktywnego domku. |
| REQ-RES-003 | MUST | Max jedna aktywna rezerwacja uczestnika na wydarzenie (unikalny indeks częściowy w bazie). |
| REQ-RES-004 | MUST | **Brak overbookingu:** liczba aktywnych rezerwacji domku ≤ liczba slotów, gwarantowane transakcją z blokadą wiersza domku (`SELECT … FOR UPDATE`). Przy konflikcie: czytelny komunikat i odświeżony stan domku. |
| REQ-RES-005 | MUST | Uczestnik widzi „Moja rezerwacja” (domek, status, płatność, nicki współlokatorów) i może ją **anulować** do zamknięcia zapisów (`reservationClosesAt`); osobnego terminu anulowania nie ma. |
| REQ-RES-006 | MUST | Uczestnik może **zmienić domek** atomowo (jeśli nowy domek pełny — stara rezerwacja zostaje). |
| REQ-RES-007 | MUST | Admin: lista rezerwacji z filtrem (domek, status, płatność) i wyszukiwaniem po nicku/nazwisku/e-mailu; podsumowanie: zajęte/wszystkie sloty, opłacone/nieopłacone. |
| REQ-RES-008 | MUST | Admin: anulowanie, przeniesienie do innego domku (z kontrolą slotów), oznaczanie `PAID/UNPAID` (z datą oznaczenia), notatka admina. |
| REQ-RES-009 | MUST | Admin: eksport CSV (domek, nick, imię, nazwisko, e-mail, telefon, płatność, uwagi). |
| REQ-RES-010 | SHOULD | Admin: ręczna rezerwacja slotu dla osoby bez konta (nick/podpis widoczny w domku, kontakt) — z pominięciem okna zapisów. |
| REQ-RES-011 | SHOULD | Audit log zmian rezerwacji (kto, kiedy, co). |
| REQ-RES-012 | COULD | Lista rezerwowa na pełny domek. |
| REQ-RES-013 | SHOULD | Admin: ręczna **blokada rezerwacji** (przełącznik per wydarzenie, w dowolnym momencie, odwracalna). Gdy włączona, uczestnik nie może zarezerwować, zmienić domku ani anulować — niezależnie od okna zapisów. Admin nadal może wszystko (REQ-RES-008, REQ-RES-010). Uczestnik widzi komunikat „Organizator zablokował zmiany w rezerwacjach”. Zmiana przełącznika trafia do audit logu. |
| REQ-RES-014 | SHOULD | Admin: wpisanie **kwoty wpłaty** per rezerwacja (zł, do 2 miejsc po przecinku; puste = brak informacji). Status płatności wynika z kwoty: `PAID`, gdy kwota ≥ cena slotu (lub kwota > 0 przy domku bez ceny), inaczej `UNPAID`. Gdy kwota < cena slotu — **niedopłata** (różnica) widoczna u admina (lista, eksport CSV, licznik) i u uczestnika w „Moja rezerwacja”. „Oznacz opłacone” wpisuje pełną cenę, „Cofnij wpłatę” czyści kwotę. Zmiana trafia do audit logu. |

## Kryteria akceptacji

- **AC-RES-001** — *Given* domek z 2 wolnymi slotami, *When* uczestnik zarezerwuje, *Then* rezerwacja ma status `CONFIRMED`, a domek pokazuje 1 wolny slot.
- **AC-RES-002** — *Given* domek z 1 wolnym slotem, *When* dwóch uczestników **jednocześnie** wyśle rezerwację, *Then* dokładnie jedna się powiedzie, druga dostaje „Ktoś był szybszy — w tym domku nie ma już miejsc”. (Test integracyjny z równoległymi transakcjami.)
- **AC-RES-003** — *Given* 200 równoległych prób na 20 domkach, *When* test się zakończy, *Then* w żadnym domku liczba rezerwacji nie przekracza liczby slotów.
- **AC-RES-004** — *Given* uczestnik z aktywną rezerwacją, *When* kliknie „Rezerwuj” w innym domku, *Then* system proponuje „Przenieś się do tego domku” zamiast tworzyć drugą rezerwację.
- **AC-RES-005** — *Given* zapisy zostały zamknięte (`reservationClosesAt` minął), *When* uczestnik kliknie „Anuluj”, *Then* przycisk jest nieaktywny z informacją „Skontaktuj się z organizatorem”; akcja serwera odmawia. Admin nadal może anulować.
- **AC-RES-006** — *Given* zmiana domku na pełny, *When* uczestnik potwierdzi, *Then* stara rezerwacja pozostaje nienaruszona i widzi komunikat błędu.
- **AC-RES-007** — *Given* 50 rezerwacji, *When* admin kliknie „Eksport CSV”, *Then* pobiera plik UTF-8 z BOM (polskie znaki w Excelu) z 1 wierszem na rezerwację.
- **AC-RES-008** — *Given* uczestnik anuluje rezerwację, *When* mapa się odświeży, *Then* slot jest znów wolny.
- **AC-RES-009** — *Given* otwarte okno zapisów i włączona blokada rezerwacji, *When* uczestnik spróbuje zarezerwować, przenieść się lub anulować, *Then* akcja serwera odmawia z komunikatem o blokadzie, a UI pokazuje nieaktywne przyciski; admin może anulować/przenieść; *When* admin wyłączy blokadę, *Then* uczestnik znów może działać zgodnie z oknami czasowymi.
- **AC-RES-010** — *Given* domek z ceną 300 zł, *When* admin wpisze wpłatę 200 zł, *Then* rezerwacja jest `UNPAID`, a admin i uczestnik widzą „Niedopłata: 100 zł”; *When* admin wpisze 300 zł, *Then* rezerwacja jest `PAID` i notka znika; *When* uczestnik zostanie przeniesiony do domku za 350 zł, *Then* znów widać niedopłatę 50 zł.
