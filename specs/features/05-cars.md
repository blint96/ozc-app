# 05 — Samochody (galeria)

**Status:** Done (MUST + SHOULD, w tym zgłoszenia uczestników 008–014 — M8) · **Obszar:** `CAR`

## User stories
- Jako admin chcę dodać samochody biorące udział w zlocie — z nazwą i zdjęciami — żeby uczestnicy mogli na nie głosować.
- Jako uczestnik chcę przeglądać galerię aut, żeby wiedzieć, na co głosuję.
- Jako uczestnik chcę sam zgłosić swoje auto, wgrać jego zdjęcia i nim zarządzać.
- Jako admin chcę akceptować zgłoszone auta (i cofać akceptację), żeby w galerii były tylko sprawdzone zgłoszenia.

## Wymagania

| ID | Prio | Wymaganie |
|---|---|---|
| REQ-CAR-001 | MUST | Admin dodaje auto do wydarzenia: **nazwa** (np. „Toyota Supra MK4”), opcjonalnie: numer startowy, właściciel (tekst lub powiązanie z kontem uczestnika), opis, rocznik. |
| REQ-CAR-002 | MUST | Admin wgrywa **wiele zdjęć** auta (do 10, JPG/PNG/HEIC/WebP, max 15 MB każde); drag & drop, wiele plików naraz; wybór zdjęcia głównego; zmiana kolejności. |
| REQ-CAR-003 | MUST | Serwer przetwarza zdjęcia: usuwa metadane EXIF (GPS!), obraca wg EXIF, generuje miniaturę (400 px) i wersję pełną (1920 px) w WebP. |
| REQ-CAR-004 | MUST | Admin edytuje i usuwa auta. Usunięcie auta z oddanymi głosami wymaga potwierdzenia i usuwa te głosy (z wpisem do audit logu). |
| REQ-CAR-006 | MUST | Uczestnik widzi galerię aut wydarzenia (siatka miniatur, wyszukiwanie po nazwie/numerze) i stronę auta z galerią zdjęć (lightbox, swipe na telefonie). Auta nie są przypisywane do kategorii — w każdej kategorii można głosować na każde auto. |
| REQ-CAR-007 | SHOULD | Flaga „widoczne” — auto można przygotować wcześniej i opublikować później. |
| REQ-CAR-008 | SHOULD | Zalogowany uczestnik zgłasza **jedno** auto na wydarzenie: nazwa (wymagana), rocznik, opis, zdjęcia (te same limity i przetwarzanie co REQ-CAR-002/003). Zgłoszenie możliwe tylko gdy wydarzenie jest opublikowane, nie zarchiwizowane i admin włączył zgłoszenia (REQ-CAR-013). Drugie zgłoszenie → błąd „Masz już zgłoszone auto w tym wydarzeniu”. |
| REQ-CAR-009 | SHOULD | Zgłoszone auto ma status **„Oczekuje na akceptację”** i nie jest publiczne: nie ma go w galerii, na stronie auta (404), w głosowaniu ani w wynikach. Auto jest publiczne ⇔ `visible` **i** zaakceptowane. Auta dodane przez admina są zaakceptowane od razu. |
| REQ-CAR-010 | SHOULD | Uczestnik widzi swoje auto ze statusem („Oczekuje” / „Zaakceptowane” / „Akceptacja cofnięta” + powód) i **dowolnie** je edytuje: dane, zdjęcia (dodaj/usuń/kolejność/główne). Edycja **nie zmienia** statusu akceptacji. Uczestnik może usunąć auto, dopóki nie ma głosów. Edytować może wyłącznie autor zgłoszenia (i admin). |
| REQ-CAR-011 | SHOULD | Admin widzi zgłoszenia oczekujące (zakładka „Do akceptacji” z licznikiem na liście aut i na pulpicie) i **akceptuje** auto — od tej chwili jest publiczne (o ile `visible`). |
| REQ-CAR-012 | SHOULD | Admin **cofa akceptację** (opcjonalny powód widoczny dla właściciela) — auto przestaje być publiczne. **Oddane głosy zostają w bazie** (nie są kasowane); dopóki auto nie jest publiczne, nie liczą się w wynikach publicznych i nie można na nie głosować; po ponownej akceptacji wracają. Admin może ponownie zaakceptować auto w dowolnym momencie. |
| REQ-CAR-013 | SHOULD | Przełącznik per wydarzenie „Uczestnicy mogą zgłaszać auta” (domyślnie wyłączony). Wyłączenie blokuje nowe zgłoszenia; istniejące auta uczestnicy nadal mogą edytować. |
| REQ-CAR-014 | SHOULD | Zgłoszenie, akceptacja i cofnięcie akceptacji zapisywane w audit logu. Jeśli SMTP skonfigurowany (REQ-ADM-001) — e-mail do właściciela o akceptacji / cofnięciu (outbox). |

## Kryteria akceptacji

- **AC-CAR-001** — *Given* admin w formularzu auta, *When* przeciągnie 6 zdjęć i zapisze, *Then* auto ma 6 zdjęć, pierwsze jest główne, a galeria pokazuje miniatury WebP.
- **AC-CAR-002** — *Given* zdjęcie z telefonu z danymi GPS w EXIF, *When* zostanie wgrane, *Then* plik serwowany publicznie nie zawiera metadanych GPS.
- **AC-CAR-003** — *Given* plik `.exe` przemianowany na `.jpg`, *When* admin go wgra, *Then* upload jest odrzucony (walidacja zawartości, nie rozszerzenia).
- **AC-CAR-004** — *Given* auto z flagą „widoczne” = nie, *When* uczestnik otworzy galerię lub głosowanie, *Then* auta nie ma na liście.
- **AC-CAR-005** — *Given* włączone zgłoszenia, *When* uczestnik zgłosi auto z 3 zdjęciami, *Then* auto ma status „Oczekuje”, nie ma go w `/e/[slug]/auta`, w głosowaniu ani w wynikach, a `/e/[slug]/auta/[carId]` zwraca 404.
- **AC-CAR-006** — *Given* uczestnik ma już zgłoszone auto w wydarzeniu, *When* spróbuje zgłosić drugie, *Then* akcja jest odrzucona z komunikatem po polsku.
- **AC-CAR-007** — *Given* zgłoszenia wyłączone, *When* uczestnik spróbuje zgłosić auto, *Then* akcja jest odrzucona.
- **AC-CAR-008** — *Given* auto oczekujące, *When* admin je zaakceptuje, *Then* auto jest w galerii i można na nie głosować.
- **AC-CAR-009** — *Given* zaakceptowane auto, *When* właściciel zmieni nazwę i podmieni zdjęcia, *Then* auto pozostaje zaakceptowane i widoczne z nowymi danymi.
- **AC-CAR-010** — *Given* zaakceptowane auto z 5 głosami, *When* admin cofnie akceptację, *Then* auto znika z galerii i głosowania, `castVote` je odrzuca, wyniki publiczne go nie zawierają, a 5 głosów pozostaje w bazie; *When* admin ponownie je zaakceptuje, *Then* wyniki znów liczą te 5 głosów.
- **AC-CAR-011** — *Given* auto uczestnika A, *When* uczestnik B wywoła edycję auta lub upload zdjęcia, *Then* akcja zwraca „Brak uprawnień”.
