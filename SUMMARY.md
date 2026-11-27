# Podsumowanie realizacji (2026-11-27)

Kamienie milowe M0–M6 są zrobione i gotowe do testów. Aplikacja działa lokalnie na **http://localhost:3000**
z czystymi danymi demo. Zostało tylko wdrożenie na VPS — czeka na domenę i serwer.

## Co działa

- **Konta:** rejestracja, logowanie, profil, usuwanie konta. Admin resetuje hasła i nadaje role. Jest limit prób logowania.
- **Wydarzenia:** wiele edycji, szkic / opublikowane / archiwum, okna czasowe w czasie polskim, duplikowanie edycji.
- **Mapa i domki:** edytor admina (prostokąty, wielokąty, punkty typu parking/scena, import CSV, zdjęcia domków).
  Mapa dla uczestnika ma kolory i wzory stanów, zoom palcami, panel z dołu na telefonie i widok listy.
  Obłożenie odświeża się co 15 s.
- **Rezerwacje:** blokada w bazie, więc domek nie może się przepełnić. „Moja rezerwacja” pozwala anulować i przenieść
  się do innego domku. W panelu admina są filtry, oznaczanie wpłat, ręczne rezerwacje, eksport CSV i historia zmian.
- **Auta:** wgrywanie wielu zdjęć przeciąganiem, także HEIC z iPhone'a. Serwer usuwa z nich dane GPS.
  Galeria ma powiększanie zdjęć i przesuwanie palcem.
- **Głosowanie:** postęp „2/4”, zmiana głosu, głosowanie ze strony auta, kody QR do wydruku, wyniki na żywo
  i publikacja podium.
- **E-maile:** opcjonalne. Sprawdzone na żywo w Mailpit — potwierdzenie rezerwacji dochodzi.
- **Wdrożenie:** Dockerfile, docker-compose (aplikacja + baza + Caddy), backup i odtwarzanie, test obciążeniowy, CI,
  instrukcja [`docs/deploy.md`](docs/deploy.md).

## Jak to zostało sprawdzone

- Po każdym kamieniu milowym uruchamiane były testy i robiony commit.
- **85 testów** logiki (Vitest) na prawdziwym Postgresie przechodzi. Jeden z nich wysyła 200 równoczesnych rezerwacji
  na 20 domków i żaden domek się nie przepełnia.
- **35 testów w przeglądarce** (Playwright) przechodzi, w tym ekran telefonu 375 px.
- Cały zestaw produkcyjny uruchomiony lokalnie pod http://localhost przeszedł test dymny.
- Backup → skasowanie wszystkich danych z Dockera → odtworzenie: wydarzenia i zdjęcia wróciły.
- Test obciążeniowy (k6) na 300 użytkowników: 95% odpowiedzi poniżej 45 ms, zero błędów. To wynik na laptopie
  (8 rdzeni); na VPS z 2 rdzeniami trzeba go powtórzyć.
- Osobny agent zrobił przegląd bezpieczeństwa. Nie znalazł nic krytycznego. Poprawione zostało to, co wskazał:
  - równoległe próby logowania omijały limit,
  - link powrotu po logowaniu dało się przekierować na obcą stronę,
  - admin mógł zmieniać zarchiwizowane wydarzenie,
  - ukryte auto mogło pojawić się na podium,
  - limity uploadu (rozmiar żądania, liczba zdjęć domku, rozmiar plików HEIC).

  Po poprawkach wszystkie testy znów przechodzą.

## Co warto wiedzieć

- **Porty:** baza działa na porcie **5433**, a skrzynka testowa Mailpit na **http://localhost:8026**. Domyślne
  5432 i 8025 zajmują inne projekty w Dockerze na tym laptopie — nie były ruszane. Porty ustawia się w `.env`.
- **Dodatkowe poprawki po drodze:**
  - formularz po błędzie czyścił wszystkie wpisane pola,
  - kliknięcie „Zaloguj” na wolnym telefonie, zanim strona się w pełni załaduje, mogło wysłać hasło w adresie URL,
  - po narysowaniu kształtu w edytorze mapy kształt od razu się odznaczał.
- **Decyzje do potwierdzenia:** to, czego specyfikacja nie rozstrzygała, zostało zrobione według domyślnych wartości
  i opisane w [`specs/open-questions.md`](specs/open-questions.md) (pozycje D1–D10). Jedna wymaga uwagi:
  limit **5 rejestracji na godzinę z jednego IP** jest zgodny ze specyfikacją, ale na zlocie wiele osób może
  korzystać z tego samego Wi-Fi ośrodka.
- **Czego nie zrobiono:**
  - wdrożenia na prawdziwy VPS (TV.3) — czeka na domenę,
  - kamienia M7 („COULD”, backlog),
  - CI (`.github/workflows/ci.yml`) jest napisane, ale nie było jeszcze uruchomione na GitHubie.

## Checklista do testów

Pełna lista punktów: [`docs/checklista-testow.md`](docs/checklista-testow.md). W skrócie:

1. **Start:** `npm run dev`. Konta: `admin@ozc.local` / `Admin-ozc-2026!` oraz uczestnicy, np.
   `bambo@ozc.local` / `Zlot-demo-2026!` (też `kizior@`, `turbo@`, `jdm@`, `zosia@`, `marek@ozc.local`).
2. **Mapa na telefonie:** powiększanie palcami, dotknięcie domku otwiera panel z dołu, kolory stanów,
   lista nicków w Domku 7.
3. **Rezerwacja:** zarezerwuj, przenieś się do innego domku, anuluj. Sprawdź, czy w drugiej przeglądarce
   obłożenie odświeża się samo.
4. **Edytor mapy admina:** narysuj prostokąt i wielokąt, przeciągnij wierzchołki, zapisz.
5. **Panel rezerwacji admina:** oznacz wpłatę, przenieś kogoś, dodaj rezerwację ręczną. Otwórz eksport CSV
   w Excelu i sprawdź polskie znaki.
6. **Auta:** wgraj prawdziwe zdjęcia z telefonu, w tym HEIC. Sprawdź galerię i przesuwanie palcem.
7. **Głosowanie:** zagłosuj w kilku kategoriach. Jako admin zamknij głosowanie i opublikuj wyniki.
8. **E-maile:** zajrzyj do Mailpit na http://localhost:8026.
9. **Opcjonalnie:** uruchom zestaw produkcyjny i przećwicz backup oraz odtwarzanie (sekcja 7 checklisty).

## Przydatne komendy

| Komenda | Opis |
|---|---|
| `docker compose -f docker-compose.dev.yml up -d` | Postgres + Mailpit |
| `npm run dev` | Serwer deweloperski (http://localhost:3000) |
| `npm run db:reset` | Wyczyść bazę i załaduj dane demo |
| `npm test` | Testy unit + integracyjne |
| `npm run build && npm run test:e2e` | Testy E2E w przeglądarce |
| `docker compose --env-file .env.stack up -d --build` | Pełny stos produkcyjny pod http://localhost |
