# Architektura

**Status:** Draft

## Widok wdrożeniowy

```
            Internet (443/80)
                  │
          ┌───────▼────────┐
          │     caddy      │  TLS (Let's Encrypt), gzip/zstd,
          │ reverse proxy  │  /uploads/* → static z wolumenu
          └───────┬────────┘
                  │ :3000
          ┌───────▼────────┐        ┌──────────────┐
          │      app       │───────►│      db      │
          │ Next.js (node) │  5432  │ Postgres 16  │
          │ + email worker │        └──────┬───────┘
          └───────┬────────┘               │
                  │                    vol: pgdata
             vol: uploads
```

Jeden proces `app` obsługuje SSR, Server Actions, route handlers (`/api/*`) oraz — tylko gdy
skonfigurowano SMTP — lekki worker wysyłki e-maili (pętla co 10 s na `OutboxEmail`, `FOR UPDATE SKIP LOCKED`).

## Struktura repozytorium (docelowa)

```
/
├── specs/                    # specyfikacje (ten katalog)
├── docs/deploy.md            # instrukcja wdrożenia
├── docker-compose.yml
├── Caddyfile
├── Dockerfile
├── .env.example
├── scripts/backup.sh, restore.sh
├── prisma/schema.prisma, migrations/, seed.ts
├── src/
│   ├── app/
│   │   ├── (public)/page.tsx                 # lista wydarzeń
│   │   ├── (public)/e/[slug]/...             # strona wydarzenia, mapa, auta, głosowanie
│   │   ├── (auth)/login, profile
│   │   ├── admin/...                         # panel admina
│   │   └── api/health, api/events/[slug]/occupancy
│   ├── domain/               # czysta logika biznesowa (bez Next.js) — testowana unitowo
│   │   ├── reservations.ts   # reserve, cancel, move — transakcje
│   │   ├── voting.ts
│   │   ├── events.ts         # okna czasowe, duplikacja
│   │   └── policies.ts       # kto może co (autoryzacja)
│   ├── server/               # db client, sesje/auth, mailer (opcjonalny), uploads, rate-limit
│   ├── components/
│   │   ├── map/SiteMap.tsx           # widok uczestnika
│   │   ├── map/MapEditor.tsx         # edytor admina
│   │   └── ui/...                    # shadcn
│   └── lib/                  # zod schemas, utils, format dat
└── tests/
    ├── integration/          # Vitest + Postgres (testcontainers / docker)
    └── e2e/                  # Playwright
```

**Zasada:** Server Actions są cienkie — walidacja Zod → `policies` → funkcja z `domain/`.
Logika rezerwacji/głosowania nie zależy od Next.js, więc testy integracyjne wołają ją bezpośrednio.

## Kluczowe decyzje techniczne

### D1. Mapa: obraz + SVG z normalizowanymi współrzędnymi
- `<svg viewBox="0 0 W H">` z `<image href=mapa>` i `<polygon points=...>` przeliczonymi z 0–1 na W×H.
- Zoom/pan: `react-zoom-pan-pinch` (lekka, obsługuje pinch). Alternatywa: Leaflet z `CRS.Simple` — cięższa, rozważyć tylko przy bardzo dużych mapach.
- Edytor admina: własny komponent SVG (tryby: zaznacz / prostokąt / wielokąt / przesuń wierzchołek), stan w Zustand, zapis całego zestawu kształtów jedną akcją.
- Obłożenie pobierane osobno (`GET /api/events/{slug}/occupancy` → `{houseId: {taken, capacity}}`), cache 5 s, polling 15 s — geometria mapy jest statyczna i cache'owana.

### D2. Rezerwacja bez overbookingu
```ts
// domain/reservations.ts (szkic)
await db.$transaction(async (tx) => {
  const [house] = await tx.$queryRaw`SELECT id, capacity, active FROM "House"
                                     WHERE id = ${houseId} AND "eventId" = ${eventId} FOR UPDATE`;
  assertReservationWindowOpen(event, now);
  assert(house.active);
  const taken = await tx.reservation.count({ where: { houseId, status: 'CONFIRMED' } });
  if (taken >= house.capacity) throw new HouseFullError();   // 1 rezerwacja = 1 slot
  return tx.reservation.create({ ... });   // unikalny indeks częściowy (userId, eventId) WHERE status='CONFIRMED'
}, { isolationLevel: 'ReadCommitted' });
```
Blokada wiersza domku serializuje rezerwacje **tego samego** domku; różne domki idą równolegle.
Zmiana domku: blokuj oba domki w kolejności rosnącego `id` (unikanie deadlocków).

### D3. Uploady
- Upload multipart przez Server Action / route handler → walidacja typu przez magic bytes (`file-type`) → `sharp` (rotate, strip metadata, resize, WebP) → zapis `uploads/{eventId}/{sha256}.webp`.
- HEIC: `sharp` z libvips z obsługą HEIF (obraz Dockera `node:22-bookworm-slim` + `libvips` z heif) — do weryfikacji w zadaniu T3.4.
- Serwowanie statyczne przez Caddy (`file_server`) — node nie obsługuje ruchu obrazów.

### D4. Uwierzytelnianie i autoryzacja
- Rejestracja / logowanie: e-mail + hasło (argon2id, `@node-rs/argon2`) →
  wygeneruj 32-bajtowy losowy token, zapisz `sha256(token)` w `Session`, token w cookie `ozc_session`.
  Przy nieistniejącym e-mailu i tak liczymy hash (stały czas odpowiedzi).
- `getCurrentUser()` czyta cookie → `Session` → `User` (cache per request).
  Jeśli `mustChangePassword` → middleware przekierowuje na `/profil/haslo`.
- `policies.ts`: `canReserve(user, event, now)`, `canVote(user, event, now)`, `requireAdmin(user)`.
- Każda Server Action zaczyna się od `const user = await requireUser()` / `requireAdmin()`.
- Akcje zmieniające rezerwacje zapisują `AuditLog` (kto, co, IP).

### D5. Czas
- Wszystko UTC w bazie; konwersja do `Europe/Warsaw` w UI (`date-fns-tz`). `now` wstrzykiwane do funkcji domenowych (testowalność okien czasowych).

### D6. Rate limiting
- Prosty limiter w Postgresie (tabela `RateLimit` z oknem przesuwnym) — bez Redisa. Wystarczy przy tej skali.

## Bezpieczeństwo — checklista
- CSRF: Server Actions Next.js (Origin check) + SameSite cookies.
- Nagłówki: CSP, X-Content-Type-Options, Referrer-Policy (w Caddy).
- Uploady: limit rozmiaru w Caddy i w aplikacji, walidacja magic bytes, losowe nazwy, brak wykonywania.
- Dane osobowe innych uczestników: tylko nick, nigdy e-mail/imię/telefon (poza adminem).
