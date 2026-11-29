# 03 — Mapa ośrodka i domki

**Status:** Done (MUST + SHOULD; wymagania COULD w backlogu M7) · **Obszar:** `MAP`

## User stories
- Jako admin chcę wgrać plan ośrodka (zdjęcie/rzut) i zaznaczyć na nim domki, żeby uczestnicy widzieli, gdzie śpią.
- Jako uczestnik chcę widzieć na mapie, które domki są wolne, i kliknąć w domek, żeby zobaczyć szczegóły.

## Koncepcja techniczna (skrót, szczegóły w `design/architecture.md`)
- Mapa = **obraz tła** (PNG/JPG/WebP/SVG planu ośrodka) + **nakładka SVG** z kształtami domków.
- Kształt domku = wielokąt (lub prostokąt) o **współrzędnych znormalizowanych 0–1** względem obrazu
  → działa przy każdej rozdzielczości i przy podmianie obrazu na ten sam plan w lepszej jakości.
- Opcjonalnie elementy niezarezerwowalne (POI): parking, scena, toalety, plac wystawowy — tylko etykieta/ikona.

## Wymagania — admin (edytor mapy)

| ID | Prio | Wymaganie |
|---|---|---|
| REQ-MAP-001 | MUST | Admin wgrywa obraz mapy dla wydarzenia (max 15 MB; serwer generuje wersję WebP ≤ 4000 px). |
| REQ-MAP-002 | MUST | Admin rysuje domek na mapie: tryb prostokąta (przeciągnij) oraz tryb wielokąta (klikaj wierzchołki, zamknij). |
| REQ-MAP-003 | MUST | Admin może przesuwać, edytować wierzchołki i usuwać kształty; zmiany zapisywane jawnie przyciskiem „Zapisz”. |
| REQ-MAP-004 | MUST | Atrybuty domku: nazwa/numer (unikalna w wydarzeniu), liczba slotów (≥1), typ/opis, cena za miejsce (informacyjnie), zdjęcia domku (0–5), flaga „aktywny” (nieaktywny = niedostępny do rezerwacji, np. dla organizatorów). |
| REQ-MAP-005 | MUST | Nie można zmniejszyć liczby slotów poniżej liczby aktualnie zajętych. |
| REQ-MAP-006 | MUST | Nie można usunąć domku z aktywnymi rezerwacjami (najpierw anuluj/przenieś). |
| REQ-MAP-007 | SHOULD | Lista domków w formie tabeli obok mapy (edycja masowa pojemności/cen, import CSV). |
| REQ-MAP-008 | SHOULD | Elementy POI (bez rezerwacji) z etykietą i ikoną. |
| REQ-MAP-009 | COULD | Podmiana obrazu mapy z zachowaniem kształtów (współrzędne względne). |
| REQ-MAP-010 | SHOULD | Opcjonalny atrybut domku **minimalna liczba osób** (puste = brak minimum; 1 ≤ min ≤ liczba slotów). Informacyjny — nie blokuje rezerwacji. Edytowalny w formularzu domku, tabeli domków i imporcie CSV (5. kolumna `min_osob`). |

## Wymagania — uczestnik (widok mapy)

| ID | Prio | Wymaganie |
|---|---|---|
| REQ-MAP-020 | MUST | Mapa wyświetla domki pokolorowane wg stanu: **wolny** (zielony), **częściowo zajęty** (żółty), **pełny** (czerwony/szary), **nieaktywny** (szary, kreskowany), **mój domek** (wyróżniony obrysem). Kolor + wzór/ikona (dostępność — nie tylko kolor). |
| REQ-MAP-021 | MUST | Na każdym domku etykieta z numerem i liczbą wolnych miejsc (np. „7 · 2/6”). Przy zoomie etykiety (domków i POI) zachowują stały rozmiar na ekranie — nie powiększają się razem z mapą. |
| REQ-MAP-022 | MUST | Kliknięcie/tap domku otwiera panel (desktop: boczny; mobile: bottom sheet) ze szczegółami: nazwa, zdjęcia, opis, cena, wolne/wszystkie sloty, **lista nicków osób, które zarezerwowały miejsce w domku** (+ „wolne” dla pustych slotów), przycisk „Rezerwuj”. |
| REQ-MAP-023 | MUST | Mapa obsługuje zoom i przesuwanie (kółko, pinch, przyciski +/−), działa płynnie na telefonie przy 100 domkach. |
| REQ-MAP-024 | MUST | Alternatywny widok **listy domków** (filtr: tylko z wolnymi slotami) — dostępność i słabe telefony. |
| REQ-MAP-025 | SHOULD | Stan obłożenia odświeża się automatycznie (polling co 15 s lub po fokusie karty) — żeby w szczycie zapisów nie klikać w zajęte domki. |
| REQ-MAP-027 | SHOULD | Domek aktywny z minimum, w którym zajęto **od 1 do min−1** miejsc, ma osobny stan **poniżej minimum** (pomarańczowy, wzór w kropki, „!” w etykiecie) — na mapie, w liście, w panelu szczegółów (z informacją „min. N os.”) i w tabeli admina. Pusty domek pozostaje „wolny”. |
| REQ-MAP-026 | COULD | Legenda i podświetlenie domku po najechaniu na pozycję z listy. |

## Kryteria akceptacji

- **AC-MAP-001** — *Given* wgrana mapa, *When* admin narysuje prostokąt, uzupełni „Domek 7, 6 miejsc” i zapisze, *Then* domek pojawia się na mapie uczestnika w tym samym miejscu na desktopie i telefonie.
- **AC-MAP-002** — *Given* domek z 4 zajętymi miejscami, *When* admin ustawi pojemność 3, *Then* zapis jest odrzucony z komunikatem „Zajęte 4 miejsca”.
- **AC-MAP-003** — *Given* domek 6-osobowy z 6 rezerwacjami, *When* uczestnik otworzy mapę, *Then* domek jest oznaczony jako pełny, a „Rezerwuj” jest nieaktywne.
- **AC-MAP-004** — *Given* telefon 375 px szerokości, *When* uczestnik dotknie domku, *Then* otwiera się bottom sheet ze szczegółami bez przeładowania strony.
- **AC-MAP-005** — *Given* gość (niezalogowany), *When* otworzy mapę, *Then* widzi obłożenie, ale **nie** widzi nicków; „Rezerwuj” prowadzi do logowania/rejestracji i wraca do tego domku.
- **AC-MAP-007** — *Given* domek 6-osobowy z minimum 4 i 2 rezerwacjami, *When* uczestnik otworzy mapę, *Then* domek jest oznaczony jako „poniżej minimum” (2/4 os.), a „Rezerwuj” pozostaje aktywne; po 4. rezerwacji staje się „częściowo zajęty”.
- **AC-MAP-006** — *Given* „Bambo” i „Kizior” zarezerwowali miejsca w 4-osobowym Domku 7, *When* zalogowany uczestnik otworzy Domek 7, *Then* widzi listę: Bambo, Kizior, wolne, wolne — i żadnych e-maili ani nazwisk.
