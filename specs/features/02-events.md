# 02 — Wydarzenia (wiele edycji)

**Status:** Done (MUST + SHOULD; wymagania COULD w backlogu M7) · **Obszar:** `EVT`

## User stories
- Jako admin chcę tworzyć kolejne edycje zlotu, żeby co roku nie stawiać systemu od nowa.
- Jako admin chcę zduplikować poprzednią edycję z mapą i domkami, bo ośrodek zwykle się nie zmienia.
- Jako uczestnik chcę widzieć listę aktualnych wydarzeń i wejść w to, które mnie interesuje.

## Model pojęciowy
Wydarzenie ma: nazwę, `slug` (URL, np. `ozc-2026`), opis (markdown), miejsce, daty
rozpoczęcia/zakończenia, zdjęcie główne, oraz **niezależne okna czasowe**:

- **okno zapisów** (`reservationOpensAt`, `reservationClosesAt`),
- (anulowanie i zmiana domku przez uczestnika możliwe do zamknięcia zapisów — brak osobnego terminu anulowania),
- **ręczna blokada rezerwacji** (`reservationsLocked`, REQ-RES-013) — nadrzędna wobec okna zapisów,
- **okno głosowania** (`votingOpensAt`, `votingClosesAt`) + ręczny przełącznik admina.

Status: `DRAFT` (widoczne tylko dla admina) → `PUBLISHED` → `ARCHIVED` (tylko do odczytu).

## Wymagania

| ID | Prio | Wymaganie |
|---|---|---|
| REQ-EVT-001 | MUST | Admin tworzy, edytuje i archiwizuje wydarzenia. Usunąć można tylko wydarzenie `DRAFT` bez rezerwacji. |
| REQ-EVT-002 | MUST | `slug` unikalny; strona wydarzenia pod `/e/{slug}`. |
| REQ-EVT-003 | MUST | Wydarzenia `DRAFT` niewidoczne dla nie-adminów (404). |
| REQ-EVT-004 | MUST | Strona główna listuje wydarzenia `PUBLISHED` (najbliższe najpierw); gdy jest dokładnie jedno aktywne — przekierowuje na nie. |
| REQ-EVT-005 | MUST | Rezerwacje możliwe tylko gdy `PUBLISHED` i teraz ∈ okno zapisów. Poza oknem mapa jest tylko do podglądu z komunikatem („Zapisy od 1 marca, 20:00”). |
| REQ-EVT-006 | MUST | `ARCHIVED` = całkowicie tylko do odczytu (brak rezerwacji, anulowań, głosów). |
| REQ-EVT-007 | SHOULD | Duplikacja wydarzenia: kopiuje mapę, domki (z cenami i liczbą slotów), kategorie głosowania; **nie** kopiuje rezerwacji, aut ani głosów. Nowe wydarzenie ma status `DRAFT`. |
| REQ-EVT-008 | SHOULD | Strefa czasowa wydarzeń: `Europe/Warsaw`; daty wyświetlane w tej strefie, przechowywane w UTC. |
| REQ-EVT-009 | COULD | Licznik do otwarcia zapisów na stronie wydarzenia. |

## Kryteria akceptacji

- **AC-EVT-001** — *Given* wydarzenie `DRAFT`, *When* uczestnik otworzy `/e/{slug}`, *Then* dostaje 404; admin widzi podgląd z banerem „Szkic”.
- **AC-EVT-002** — *Given* okno zapisów jeszcze nieotwarte, *When* uczestnik kliknie domek, *Then* widzi szczegóły, ale przycisk „Rezerwuj” jest nieaktywny z datą otwarcia; akcja serwera też odmawia.
- **AC-EVT-003** — *Given* wydarzenie 2026 z mapą, 20 domkami i 5 kategoriami, *When* admin wybierze „Duplikuj”, *Then* powstaje `DRAFT` z tą samą mapą, 20 domkami, 5 kategoriami, 0 rezerwacji, 0 aut.
- **AC-EVT-004** — *Given* wydarzenie `ARCHIVED`, *When* ktokolwiek spróbuje rezerwacji/głosu, *Then* akcja jest odrzucona.
- **AC-EVT-005** — *Given* próba nadania istniejącego `slug`, *When* admin zapisze formularz, *Then* widzi błąd walidacji.
