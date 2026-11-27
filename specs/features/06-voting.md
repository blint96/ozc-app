# 06 — Kategorie i głosowanie

**Status:** Done (MUST + SHOULD; wymagania COULD w backlogu M7) · **Obszar:** `VOTE`

## Reguły
- Głosować może **każdy zalogowany uczestnik** (rezerwacja nie jest wymagana).
- W każdej kategorii można wybrać **dowolne auto** z wydarzenia — auta nie są przypisywane do kategorii.
- **1 głos na uczestnika na kategorię.** To samo auto może dostać od jednej osoby głosy w kilku kategoriach.
- Głos można **zmienić** do zamknięcia głosowania.
- Wyniki domyślnie **ukryte** do decyzji admina.

## User stories
- Jako admin chcę zdefiniować kategorie (np. „Best in Show”, „Najlepszy JDM”, „Najlepszy klasyk”).
- Jako uczestnik chcę oddać głos w każdej kategorii z telefonu.
- Jako admin chcę widzieć wyniki na żywo i ogłosić zwycięzców.

## Wymagania

| ID | Prio | Wymaganie |
|---|---|---|
| REQ-VOTE-001 | MUST | Admin tworzy/edytuje/usuwa kategorie: nazwa, opis, ikona/emoji, kolejność. Usunięcie kategorii z głosami wymaga potwierdzenia. |
| REQ-VOTE-002 | MUST | Głosowanie otwarte, gdy: wydarzenie `PUBLISHED` **i** (przełącznik admina „Głosowanie otwarte” = ON **lub** teraz ∈ okno głosowania). Admin może zamknąć ręcznie w dowolnym momencie. |
| REQ-VOTE-003 | MUST | Strona „Głosowanie”: lista kategorii; w każdej siatka wszystkich widocznych aut wydarzenia (miniatura + nazwa), wybór jednego, „Oddaj głos”. Widoczne, w których kategoriach już zagłosowano. |
| REQ-VOTE-004 | MUST | Unikalność (uczestnik, kategoria) egzekwowana w bazie; ponowny głos = zmiana (upsert). |
| REQ-VOTE-005 | MUST | Walidacja po stronie serwera: zalogowany, głosowanie otwarte, auto i kategoria należą do tego samego wydarzenia, auto widoczne. |
| REQ-VOTE-006 | MUST | Admin widzi wyniki na żywo: ranking aut w każdej kategorii, liczba głosów, liczba głosujących. |
| REQ-VOTE-007 | MUST | Admin może **opublikować wyniki** — uczestnicy widzą podium (top 3) w każdej kategorii. |
| REQ-VOTE-008 | SHOULD | Remisy wyraźnie oznaczone w panelu admina (bez automatycznego rozstrzygania). |
| REQ-VOTE-009 | SHOULD | Na stronie auta przyciski „Głosuj w kategorii X” (szybkie głosowanie stojąc przy aucie) + kod QR auta do wydruku. |
| REQ-VOTE-010 | COULD | Eksport wyników do CSV / ekran ogłoszenia wyników na rzutnik. |

## Kryteria akceptacji

- **AC-VOTE-001** — *Given* otwarte głosowanie i 3 kategorie, *When* uczestnik zagłosuje w 2, *Then* widzi „2/3 kategorii” i oznaczenie, gdzie jeszcze nie głosował.
- **AC-VOTE-002** — *Given* uczestnik zagłosował na auto A w „JDM”, *When* zagłosuje na B w „JDM”, *Then* ma w tej kategorii jeden głos — na B.
- **AC-VOTE-003** — *Given* uczestnik zagłosował na auto A w „JDM”, *When* zagłosuje na A także w „Best in Show”, *Then* oba głosy są ważne.
- **AC-VOTE-004** — *Given* zalogowany uczestnik bez rezerwacji, *When* odda głos, *Then* głos jest przyjęty.
- **AC-VOTE-005** — *Given* głosowanie zamknięte, *When* uczestnik wyśle głos (także bezpośrednio do akcji serwera), *Then* głos jest odrzucony.
- **AC-VOTE-006** — *Given* wyniki nieopublikowane, *When* uczestnik otworzy stronę wyników, *Then* widzi „Wyniki zostaną ogłoszone wkrótce” i nie ma dostępu do liczby głosów (także przez API).
- **AC-VOTE-007** — *Given* 2 równoległe żądania tego samego uczestnika w tej samej kategorii, *When* oba się wykonają, *Then* w bazie jest dokładnie 1 głos.
- **AC-VOTE-008** — *Given* auto z innego wydarzenia, *When* ktoś spróbuje na nie zagłosować w kategorii tego wydarzenia, *Then* głos jest odrzucony.
