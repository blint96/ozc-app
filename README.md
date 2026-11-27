# OZC — system zapisów na zlot motoryzacyjny

Aplikacja webowa do obsługi corocznego zlotu motoryzacyjnego:

- **wiele wydarzeń** (edycje zlotu: 2026, 2027, …),
- **rezerwacja miejsc w domkach** przez interaktywną mapę ośrodka,
- **galeria samochodów** dodawana przez admina (zdjęcia + nazwy),
- **głosowanie uczestników** w kategoriach zdefiniowanych przez admina,
- **uruchamianie na własnym VPS** (Docker Compose).

Projekt prowadzony metodą **Spec-Driven Development** — zaczynaj od [`specs/README.md`](specs/README.md).

## Jak uruchomić lokalnie (AC-OPS-010)

Wymagania: Docker + Docker Compose, Node 22.

```bash
cp .env.example .env                                   # 1. konfiguracja (działa od razu)
docker compose -f docker-compose.dev.yml up -d         # 2. Postgres 16 + Mailpit
npm install                                            # 3. zależności
npm run db:migrate && npm run seed                     # 4. schemat + dane demo
npm run dev                                            # 5. http://localhost:3000
```

> Jeśli porty 5432 / 8025 / 1025 są zajęte przez inne projekty, zmień w `.env` zmienne
> `OZC_DB_PORT`, `OZC_MAILPIT_UI_PORT`, `OZC_SMTP_PORT` oraz odpowiednio `DATABASE_URL`,
> `TEST_DATABASE_URL` i `SMTP_PORT`.

### Konta demo (z seeda)

| Rola | E-mail | Hasło |
|---|---|---|
| Admin | `admin@ozc.local` | `ADMIN_PASSWORD` z `.env` (domyślnie `Admin-ozc-2026!`) |
| Uczestnicy | `bambo@ozc.local`, `kizior@ozc.local`, `turbo@ozc.local`, `jdm@ozc.local`, `zosia@ozc.local`, `marek@ozc.local` | `SEED_USER_PASSWORD` (domyślnie `Zlot-demo-2026!`) |

Seed tworzy wydarzenie **OZC 2026** (`/e/ozc-2026`, opublikowane, zapisy i głosowanie otwarte) z mapą demo,
15 domkami, 10 autami ze zdjęciami i 4 kategoriami, oraz szkic **OZC Zima 2027**.

## Przydatne komendy

| Komenda | Opis |
|---|---|
| `npm run dev` | Serwer deweloperski z hot reload |
| `npm test` | Testy unit + integracyjne (Vitest, osobna baza `ozc_test`, migrowana automatycznie) |
| `npm run test:e2e` | Testy E2E (Playwright; wymaga `npm run build`, baza `ozc_e2e`) |
| `npm run typecheck` / `npm run lint` | TypeScript / ESLint |
| `npm run db:migrate` | Zastosuj migracje |
| `npm run db:reset` | Wyczyść bazę i zaseeduj od nowa (AC-OPS-011) |
| `npm run seed` | Odtwórz dane demo (czyści wydarzenia, zachowuje konta spoza seeda) |
| `npm run admin:create -- --email x@y.pl --nick Szef --password '…'` | Utwórz / awansuj admina |

Podgląd e-maili (gdy `SMTP_HOST` ustawiony na Mailpit): http://localhost:8025 (lub port z `OZC_MAILPIT_UI_PORT`).

## Dokumentacja

| Dokument | Zawartość |
|---|---|
| [specs/constitution.md](specs/constitution.md) | Zasady niezmienne: stack, jakość, bezpieczeństwo |
| [specs/product.md](specs/product.md) | Wizja, role, słownik, zakres |
| [specs/features/](specs/features/) | Specyfikacje funkcjonalne z kryteriami akceptacji |
| [specs/design/](specs/design/) | Architektura, model danych, trasy/API |
| [specs/tasks.md](specs/tasks.md) | Plan implementacji w kamieniach milowych |
| [specs/open-questions.md](specs/open-questions.md) | Decyzje do podjęcia |
| [docs/deploy.md](docs/deploy.md) | Wdrożenie na VPS, backup i odtwarzanie |
| [docs/checklista-testow.md](docs/checklista-testow.md) | Checklista testów manualnych |
