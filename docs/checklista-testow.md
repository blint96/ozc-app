# Checklista testów manualnych (odbiór M0–M6)

Automaty: `npm test` (80 testów unit/integracyjnych na Postgresie) i `npm run build && npm run test:e2e`
(35 scenariuszy Playwright, w tym telefon 375 px) — wszystkie zielone na 2026-11-27.
Poniżej to, co warto sprawdzić **własnymi oczami** (wygląd, wygoda, dotyk na telefonie).

## 0. Start

- [ ] `docker compose -f docker-compose.dev.yml up -d` → `npm run db:reset` → `npm run dev` → http://localhost:3000
      (na tym laptopie: baza na porcie **5433**, Mailpit na **http://localhost:8026** — porty 5432/8025 zajmują inne projekty)
- [ ] Konta: admin `admin@ozc.local` / `Admin-ozc-2026!`; uczestnicy `bambo@`, `kizior@`, `turbo@`, `jdm@`, `zosia@`, `marek@ozc.local` / `Zlot-demo-2026!`
- [ ] `/` przekierowuje na `/e/ozc-2026` (jedno aktywne wydarzenie)

## 1. Konta (AUTH)

- [ ] Rejestracja nowego konta: od razu zalogowany, nick w nagłówku
- [ ] Nick `bambo` (inna wielkość liter) → „Ten nick jest już zajęty”; e-mail ` Bambo@OZC.local ` → „Konto z tym e-mailem już istnieje”
- [ ] Hasło `password` / `12345678` → odrzucone jako zbyt popularne; błędny formularz **nie czyści** wpisanych pól
- [ ] Złe hasło i nieistniejący e-mail → ten sam komunikat
- [ ] 11× złe hasło na jedno konto → komunikat o blokadzie (także przy dobrym haśle, przez 15 min)
- [ ] Profil: zmiana nicku, telefonu; zmiana hasła wylogowuje drugą przeglądarkę (np. okno incognito)
- [ ] Admin → Użytkownicy → „Resetuj hasło” pokazuje hasło tymczasowe; użytkownik po zalogowaniu trafia na zmianę hasła i nie może wejść nigdzie indziej
- [ ] Admin nadaje / odbiera rolę admina innemu kontu; samemu sobie nie może
- [ ] Uczestnik wpisuje `/admin` → 404
- [ ] Profil → „Usuń konto” (z hasłem): wylogowanie, rezerwacja zniknęła z mapy

## 2. Wydarzenia (EVT)

- [ ] Admin → Nowe wydarzenie; zajęty slug → błąd przy polu
- [ ] Szkic „OZC Zima 2027”: uczestnik/gość → 404, admin → baner „Szkic”
- [ ] Daty w formularzu w czasie polskim (wpisz 20:00 → na stronie wydarzenia 20:00)
- [ ] „Duplikuj” OZC 2026 → nowy szkic z mapą, domkami i kategoriami, bez rezerwacji i aut
- [ ] Status „Zarchiwizowane” → brak możliwości rezerwacji/anulowania/głosowania

## 3. Mapa i domki (MAP) — koniecznie też na telefonie

- [ ] Kolory + wzory: wolny / częściowo (paski) / pełny (krata, Domek 3) / niedostępny (Domek 15) / mój (niebieski obrys + ★)
- [ ] Etykiety „7 · 2/4” (wolne/wszystkie)
- [ ] Zoom: kółko myszy, przyciski +/−, **pinch na telefonie**, przesuwanie palcem
- [ ] Tap domku na telefonie → bottom sheet; na desktopie → panel boczny; link z `?house=` otwiera domek
- [ ] Gość: obłożenie bez nicków; „Zaloguj się, aby zarezerwować” → po zalogowaniu wraca do tego domku
- [ ] Zalogowany: Domek 7 → Bambo, Kizior, wolne, wolne (bez e-maili/nazwisk)
- [ ] Przełącznik „Lista” + filtr „Tylko z wolnymi miejscami”
- [ ] Dwie przeglądarki: rezerwacja w jednej → druga odświeża obłożenie w ≤ 15 s (lub po powrocie do karty)
- [ ] Admin → Mapa i domki: narysuj prostokąt, wielokąt (klik wierzchołków, zamknij pierwszym punktem/Enter), przeciągnij kształt, przeciągnij wierzchołek, kwadracik na krawędzi = nowy wierzchołek, Alt+klik = usuń wierzchołek, Ctrl+Z, Delete, „Zapisz”
- [ ] Pojemność Domku 7 = 1 → „Zajęte 2 miejsca”; usunięcie domku z rezerwacjami → odmowa
- [ ] Zdjęcia domku (do 5) widoczne w panelu uczestnika
- [ ] Import CSV (pod tabelą domków), np. `Domek 1;6;350;tak` → Zapisz
- [ ] Podmiana obrazu mapy zachowuje kształty
- [ ] Punkty POI (Parking, Scena…) wyświetlają się, nie są klikalne

## 4. Rezerwacje (RES)

- [ ] Rezerwacja z uwagami i akceptacją regulaminu → „Moja rezerwacja” (domek, płatność, współlokatorzy)
- [ ] Mając rezerwację, otwórz inny domek → „Przenieś się do tego domku”
- [ ] Anulowanie → slot znów wolny; po terminie anulowania przycisk nieaktywny z „skontaktuj się z organizatorem”
- [ ] Admin → Rezerwacje: filtry (domek/status/płatność), wyszukiwanie po nicku/nazwisku/e-mailu, podsumowanie slotów i wpłat
- [ ] Admin: „Oznacz opłacone” (z datą), „Przenieś”, „Anuluj”, notatka, ręczna rezerwacja dla osoby bez konta (podpis widoczny w domku)
- [ ] Eksport CSV otwiera się w Excelu/LibreOffice z poprawnymi polskimi znakami
- [ ] „Historia zmian” na dole strony rezerwacji (kto, co, IP)
- [ ] Mailpit (http://localhost:8026): e-mail potwierdzenia / anulowania / przeniesienia przez admina

## 5. Auta (CAR)

- [ ] Admin → Auta → Dodaj: przeciągnij kilka zdjęć naraz (w tym **zdjęcie z iPhone'a .HEIC**), pierwsze = główne
- [ ] Zmiana kolejności (przeciąganie lub strzałki), gwiazdka = zdjęcie główne, usuwanie, limit 10
- [ ] Plik nie-obrazek przemianowany na .jpg → odrzucony
- [ ] Zdjęcie z GPS: pobierz z galerii i sprawdź (np. exiftool / właściwości pliku) — brak metadanych
- [ ] „Ukryj” auto → znika z galerii i głosowania
- [ ] Galeria: wyszukiwanie (nazwa / `#numer`), lightbox, **swipe na telefonie**
- [ ] Usunięcie auta z głosami wymaga zaznaczenia potwierdzenia

## 6. Głosowanie (VOTE)

- [ ] Strona „Głosowanie”: postęp „2/4 kategorii”, oznaczenie kategorii bez głosu, zmiana głosu
- [ ] To samo auto w dwóch kategoriach — oba głosy
- [ ] Strona auta: przyciski „Głosuj: …”
- [ ] Admin → Głosowanie: wyniki na żywo (odświeżanie co 10 s), liczba głosujących, oznaczenie „remis”
- [ ] „Zamknij głosowanie” → uczestnik nie może głosować; „Opublikuj wyniki” → podium na `/e/ozc-2026/wyniki`
- [ ] Przed publikacją: „Wyniki zostaną ogłoszone wkrótce”
- [ ] Admin → Kategorie: dodaj / edytuj / kolejność / usuń
- [ ] Admin → Auta → „Kody QR” → drukowanie; zeskanuj telefonem kod (ten sam Wi-Fi: zmień `APP_URL` na IP laptopa)

## 7. Stos produkcyjny lokalnie (opcjonalnie)

- [ ] `cp .env.stack.example .env.stack && docker compose --env-file .env.stack up -d --build` → http://localhost
- [ ] `npx playwright test -c playwright.stack.config.ts` (test dymny)
- [ ] `ENV_FILE=.env.stack ./scripts/backup.sh`, potem `ENV_FILE=.env.stack ./scripts/restore.sh backups/db-….dump backups/uploads-….tar.gz`
- [ ] `docker compose --env-file .env.stack down` (bez `-v`, jeśli chcesz zachować dane)

## 8. Czeka na Ciebie (decyzje / zasoby)

- [ ] Domena + VPS → wdrożenie wg `docs/deploy.md` (TV.3), powtórzenie testu odtworzenia (TV.4) i k6 (TV.5) na VPS
- [ ] Potwierdzenie decyzji domyślnych w `specs/open-questions.md` (sekcja „Decyzje domyślne przyjęte w implementacji”)
- [ ] Prawdziwy plan ośrodka (obraz) i treść regulaminu / RODO (`/regulamin` ma tekst przykładowy)
- [ ] Repozytorium na GitHubie (CI w `.github/workflows/ci.yml` uruchomi się po pierwszym pushu)
