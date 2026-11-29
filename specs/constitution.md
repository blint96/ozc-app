# Constitution — zasady nadrzędne

## 1. Cel techniczny
Prosta do utrzymania przez jedną osobę aplikacja, uruchamiana na jednym VPS
(2 vCPU / 2–4 GB RAM), obsługująca do kilkuset uczestników na wydarzenie
z krótkim szczytem ruchu w momencie otwarcia zapisów.

## 2. Stack (decyzja domyślna)

| Warstwa | Wybór | Uzasadnienie |
|---|---|---|
| Język | TypeScript (strict) | Jeden język front + back |
| Framework | Next.js (App Router) + Server Actions | Monolit, SSR, brak osobnego API do utrzymania |
| UI | Tailwind CSS + shadcn/ui | Szybkie, spójne, mobilne |
| Baza | PostgreSQL 16 | Transakcje i blokady wierszy — kluczowe dla rezerwacji |
| ORM | Prisma | Migracje, typy |
| Auth | Własne sesje w Postgresie (cookie + tabela `Session`), hasła argon2id | E-mail + hasło bez weryfikacji maila — prosta własna implementacja zamiast Auth.js |
| Walidacja | Zod | Wspólne schematy formularzy i akcji |
| Obrazy | `sharp` → WebP, pliki na wolumenie dysku | Bez zależności od S3 |
| Mapa | Obraz planu ośrodka + nakładka SVG (wielokąty) | Bez map geo — ośrodek to mały, własny plan |
| Testy | Vitest (unit/integracyjne), Playwright (E2E) | |
| Wdrożenie | Produkcja: k3s (Traefik) za Cloudflare, manifesty Kustomize w `deploy/k8s/`. Lokalnie/alternatywnie: Docker Compose `app` + `db` + `caddy` | Serwer docelowy ma już k3s z Traefikiem na 80/443 (patrz Rejestr decyzji) |

Zmiana stacku wymaga wpisu w „Rejestrze decyzji” poniżej.

## 3. Zasady niezmienne

1. **Spójność rezerwacji ponad wszystko.** Nigdy nie wolno przekroczyć pojemności domku —
   egzekwowane w bazie (transakcja + `SELECT … FOR UPDATE`), nie tylko w UI.
2. **Wszystko jest per wydarzenie.** Domki, mapa, rezerwacje, auta, kategorie, głosy
   należą do konkretnego `Event`. Brak globalnych danych poza użytkownikami i ustawieniami.
3. **Autoryzacja po stronie serwera** w każdej akcji. Role: `PARTICIPANT`, `ADMIN`.
4. **Mobile-first.** Uczestnicy zapisują się głównie z telefonu — mapa musi działać dotykiem.
5. **Konfiguracja przez zmienne środowiskowe**; zero sekretów w repo.
6. **Dane osobowe minimalne** (RODO): wymagane tylko e-mail i nick; imię, nazwisko, telefon opcjonalne.
   Innym uczestnikom pokazywany jest wyłącznie nick.
   Możliwość usunięcia konta.
7. **Każde kryterium akceptacji ma test.** Logika rezerwacji i głosowania — testy integracyjne na prawdziwym Postgresie.
8. **Backup bazy i uploadów** codziennie, z udokumentowaną procedurą odtworzenia.
9. **Język:** UI po polsku (i18n-ready, ale bez tłumaczeń w MVP); kod po angielsku.

## 4. Rejestr decyzji (ADR-lite)

| Data | Decyzja | Powód |
|---|---|---|
| 2026-11-27 | Stack jak w §2 | Monolit TS, minimum ruchomych części na VPS |
| 2026-11-27 | Mapa = obraz + SVG, współrzędne znormalizowane 0–1 | Niezależność od rozdzielczości obrazu, łatwy edytor |
| 2026-11-27 | Konto = e-mail (login) + hasło + nick; bez potwierdzania e-maila; reset hasła przez admina | Nick identyfikuje osoby w domkach; brak zależności od SMTP |
| 2026-11-27 | Rezerwacja = 1 slot = 1 uczestnik; płatności ręczne | Decyzja produktowa (Q1–Q3) |
| 2026-11-27 | Głosuje każdy zalogowany, 1 głos/kategorię, dowolne auto | Decyzja produktowa (Q5–Q6) |
| 2026-11-27 | SMTP opcjonalny | Logowanie nie wymaga e-maili |
| 2026-11-27 | Wersje: Next.js 16 (App Router, Turbopack, `proxy.ts`), React 19, Prisma 6 (stabilny `prisma-client-js`), Zod 4, Tailwind 4 | Najnowsze stabilne; Prisma 7 odrzucona (wymaga adapterów sterowników — więcej ruchomych części) |
| 2026-11-27 | „shadcn/ui” = własne komponenty w stylu shadcn w `src/components/ui` (bez CLI i Radix) | Mniej zależności; potrzebujemy kilku prostych komponentów |
| 2026-11-27 | Akcje admina wywołane przez nie-admina zwracają błąd „Brak uprawnień” (Server Action) / 403 (route handler); strony `/admin/**` → 404 | Server Actions nie mają statusu HTTP; nie zdradzamy istnienia panelu |
| 2026-11-27 | HEIC: dekodowanie przez `heic-convert` (WASM), gdy libvips w `sharp` nie obsługuje HEVC | Prekompilowany `sharp` wspiera tylko AVIF w kontenerze HEIF |
| 2026-11-27 | Usunięto `Event.cancellationDeadline`; anulowanie/zmiana domku do `reservationClosesAt`; dodano ręczną blokadę `reservationsLocked` (REQ-RES-013) | Decyzja właściciela — zbędne pole, prostsza konfiguracja |
| 2026-11-27 | Porty usług dev konfigurowalne w `.env` (`OZC_DB_PORT` itd.) | Na maszynie dewelopera 5432/8025 mogą być zajęte |
| 2026-11-27 | Produkcja na istniejącym k3s (serwer `cli.cykfood.com`) w namespace `ozc`, domena `czegokolwiek.pl` za Cloudflare (TLS na brzegu CF); Caddy jako sidecar w podzie aplikacji (bez TLS); obraz budowany lokalnie i importowany do containerd przez SSH; sekrety tylko na serwerze | Porty 80/443 zajmuje Traefik k3s obsługujący inną aplikację — Compose z Caddy na 80/443 niemożliwy; sidecar zachowuje nagłówki/limity/serwowanie uploadów z `Caddyfile` (Q12) |
| 2026-11-29 | Uczestnicy zgłaszają auta (1 na wydarzenie); publiczne = `visible` ∧ zaakceptowane; akceptacja niezależna od edycji; cofnięcie akceptacji nie kasuje głosów | Decyzja właściciela (Q10), REQ-CAR-008…014 |
