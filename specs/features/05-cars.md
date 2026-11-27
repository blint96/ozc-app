# 05 — Samochody (galeria)

**Status:** Done (MUST + SHOULD; wymagania COULD w backlogu M7) · **Obszar:** `CAR`

## User stories
- Jako admin chcę dodać samochody biorące udział w zlocie — z nazwą i zdjęciami — żeby uczestnicy mogli na nie głosować.
- Jako uczestnik chcę przeglądać galerię aut, żeby wiedzieć, na co głosuję.

## Wymagania

| ID | Prio | Wymaganie |
|---|---|---|
| REQ-CAR-001 | MUST | Admin dodaje auto do wydarzenia: **nazwa** (np. „Toyota Supra MK4”), opcjonalnie: numer startowy, właściciel (tekst lub powiązanie z kontem uczestnika), opis, rocznik. |
| REQ-CAR-002 | MUST | Admin wgrywa **wiele zdjęć** auta (do 10, JPG/PNG/HEIC/WebP, max 15 MB każde); drag & drop, wiele plików naraz; wybór zdjęcia głównego; zmiana kolejności. |
| REQ-CAR-003 | MUST | Serwer przetwarza zdjęcia: usuwa metadane EXIF (GPS!), obraca wg EXIF, generuje miniaturę (400 px) i wersję pełną (1920 px) w WebP. |
| REQ-CAR-004 | MUST | Admin edytuje i usuwa auta. Usunięcie auta z oddanymi głosami wymaga potwierdzenia i usuwa te głosy (z wpisem do audit logu). |
| REQ-CAR-006 | MUST | Uczestnik widzi galerię aut wydarzenia (siatka miniatur, wyszukiwanie po nazwie/numerze) i stronę auta z galerią zdjęć (lightbox, swipe na telefonie). Auta nie są przypisywane do kategorii — w każdej kategorii można głosować na każde auto. |
| REQ-CAR-007 | SHOULD | Flaga „widoczne” — auto można przygotować wcześniej i opublikować później. |
| REQ-CAR-008 | COULD | Uczestnik zgłasza swoje auto (nazwa + zdjęcia), zgłoszenie trafia do moderacji admina. |

## Kryteria akceptacji

- **AC-CAR-001** — *Given* admin w formularzu auta, *When* przeciągnie 6 zdjęć i zapisze, *Then* auto ma 6 zdjęć, pierwsze jest główne, a galeria pokazuje miniatury WebP.
- **AC-CAR-002** — *Given* zdjęcie z telefonu z danymi GPS w EXIF, *When* zostanie wgrane, *Then* plik serwowany publicznie nie zawiera metadanych GPS.
- **AC-CAR-003** — *Given* plik `.exe` przemianowany na `.jpg`, *When* admin go wgra, *Then* upload jest odrzucony (walidacja zawartości, nie rozszerzenia).
- **AC-CAR-004** — *Given* auto z flagą „widoczne” = nie, *When* uczestnik otworzy galerię lub głosowanie, *Then* auta nie ma na liście.
