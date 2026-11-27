# Wdrożenie na VPS (M-VPS)

Dotyczy: REQ-OPS-001…010, AC-OPS-001…004. Docelowo: VPS 2 vCPU / 2–4 GB RAM, Ubuntu 24.04 lub Debian 12.

## 1. Przygotowanie serwera (jednorazowo)

```bash
# jako root / sudo
apt update && apt upgrade -y
curl -fsSL https://get.docker.com | sh                       # Docker + Compose plugin
ufw default deny incoming && ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp && ufw enable   # REQ-OPS-008
```

> Docker publikuje porty z pominięciem `ufw` — dlatego w `docker-compose.yml` **tylko Caddy** wystawia porty (80/443).
> Baza danych nie ma sekcji `ports` i jest dostępna wyłącznie w sieci wewnętrznej Compose.

Rekord DNS `A` (i ewentualnie `AAAA`) domeny musi wskazywać na IP serwera **przed** pierwszym startem (Caddy pobiera certyfikat Let's Encrypt).

## 2. Instalacja aplikacji (≤ 10 komend, AC-OPS-001)

```bash
git clone <URL-repozytorium> /opt/ozc && cd /opt/ozc
cp .env.production.example .env
nano .env                       # DOMAIN, APP_URL, POSTGRES_PASSWORD, SESSION_SECRET, ADMIN_* (+ opcjonalnie SMTP_*)
docker compose up -d --build    # albo: ustaw APP_IMAGE=ghcr.io/... i `docker compose pull && docker compose up -d`
docker compose ps               # app/db: healthy, caddy: up
curl -s https://$DOMENA/api/health   # {"ok":true,"db":true}
```

- Migracje bazy uruchamiają się automatycznie przy starcie kontenera `app` (REQ-OPS-003).
- Pierwszy admin powstaje z `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NICK` (REQ-AUTH-008). Po pierwszym logowaniu
  zmień hasło w profilu i usuń `ADMIN_PASSWORD` z `.env`. Kolejnych adminów nadajesz w panelu „Użytkownicy”.
- Awaryjnie (np. jedyny admin zapomniał hasła): ustaw w `.env` **nowy** `ADMIN_EMAIL` + `ADMIN_PASSWORD`
  i wykonaj `docker compose up -d app` — przy starcie powstanie nowe konto admina, które zresetuje hasło staremu.
- Wszystkie kontenery mają `restart: unless-stopped` → wstają po restarcie VPS (AC-OPS-003).
- Logi: `docker compose logs -f app` (rotacja: 5 × 10 MB na kontener, REQ-OPS-010).

## 3. Aktualizacja

```bash
cd /opt/ozc && git pull && docker compose up -d --build
# lub z obrazem z CI (REQ-OPS-009):  docker compose pull app && docker compose up -d
```

## 4. Backup i odtwarzanie (REQ-OPS-005, AC-OPS-002)

Backup (baza `pg_dump -Fc` + archiwum uploadów, rotacja 14 dni):

```bash
./scripts/backup.sh                                # ręcznie
crontab -e                                         # codziennie o 3:30:
30 3 * * * cd /opt/ozc && ./scripts/backup.sh >> backups/backup.log 2>&1
```

Kopia poza serwerem (zalecane): zainstaluj `rclone`, skonfiguruj zdalny magazyn (`rclone config`) i dopisz do `.env`
`RCLONE_REMOTE=nazwa:bucket/ozc` — skrypt sam wyśle świeże pliki.

Odtworzenie (także na **nowym** serwerze — po krokach 1–2, z tym samym `.env`):

```bash
./scripts/restore.sh backups/db-RRRR-MM-DD_HHMMSS.dump backups/uploads-RRRR-MM-DD_HHMMSS.tar.gz
```

Procedura została przetestowana lokalnie: backup → `docker compose down -v` (usunięcie wszystkich wolumenów) →
`restore.sh` → aplikacja działa, wydarzenia, rezerwacje, głosy i zdjęcia są odtworzone.
**Powtórz test odtworzenia na czystym VPS przed otwarciem zapisów** (TV.4).

## 5. Test obciążeniowy (AC-OPS-004)

Z dowolnego komputera z Dockerem (nie z samego VPS):

```bash
docker run --rm -i -e BASE_URL=https://$DOMENA -e SLUG=ozc-2026 grafana/k6 run - < scripts/load/open-registration.js
```

Próg: p95 < 1 s, 0 % błędów 5xx. Wynik lokalny (8 CPU): p95 ≈ 45 ms, 0 błędów — na VPS 2 vCPU należy powtórzyć.

## 6. Lokalny test pełnego stosu (REQ-OPS-025)

```bash
cp .env.stack.example .env.stack        # gotowe wartości lokalne (DOMAIN=http://localhost)
docker compose --env-file .env.stack up -d --build
npx playwright test -c playwright.stack.config.ts      # test dymny: health, nagłówki, admin, upload przez Caddy
docker compose --env-file .env.stack down               # (-v usuwa też dane)
```

## 7. Monitoring (opcjonalnie, REQ-OPS-012)

Zewnętrzny ping `https://DOMENA/api/health` (np. UptimeRobot, Uptime Kuma) co 1–5 min.
