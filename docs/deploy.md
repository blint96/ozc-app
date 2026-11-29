# Wdrożenie

## A. Produkcja: k3s, `czegokolwiek.pl` (REQ-OPS-030…038)

Serwer `cli.cykfood.com` ma k3s z Traefikiem na 80/443 (obsługuje też inną aplikację w namespace `app-production` —
**nie ruszamy jej**). OZC działa w namespace `ozc`:

```
Cloudflare (TLS, tryb Full/Automatic) → Traefik (Ingress czegokolwiek.pl) → Service ozc-app
   → pod: caddy :8080 (nagłówki, /uploads, CF-Connecting-IP) → app :3000 → Service ozc-db (Postgres 16, StatefulSet)
```

| Gdzie | Co |
|---|---|
| `deploy/k8s/` (repo) | manifesty Kustomize, `Caddyfile` sidecara, CronJob backupu, `backup-now.sh`, `restore-k3s.sh`, szablon sekretów |
| `~/ozc-app/secrets.env` (serwer, chmod 600) | hasło bazy, `DATABASE_URL`, `ADMIN_*`, `SMTP_*` — **jedyne miejsce sekretów**; trzymaj kopię w menedżerze haseł |
| `~/ozc-app/k8s/` (serwer) | kopia manifestów z ostatniego wdrożenia |
| `/var/backups/ozc/` (serwer) | codzienne backupy (3:30, 14 dni) |
| PVC `local-path` | dane bazy (`pgdata-ozc-db-0`) i uploady (`ozc-uploads`) w `/var/lib/rancher/k3s/storage/` |

**Cloudflare:** SSL/TLS = Full (lub Automatic); zalecane „Always Use HTTPS”. Limit żądania w CF Free = 100 MB (aplikacja: 80 MB).

### Wdrożenie / aktualizacja (z komputera dewelopera)

```bash
./scripts/deploy-k3s.sh
```

Skrypt buduje obraz (tag = sha commita), importuje go do containerd k3s przez SSH, kopiuje manifesty, tworzy/aktualizuje
Secret z `secrets.env`, robi `kubectl apply -k`, czeka na rollout i sprawdza `https://czegokolwiek.pl/api/health`.
Przy **pierwszym** wdrożeniu generuje `secrets.env` z losowymi hasłami i **jednorazowo wypisuje hasło admina**.

### Zmiany w kodzie i migracje

1. Commit (z nowym katalogiem w `prisma/migrations/`) → `./scripts/deploy-k3s.sh`. Tag obrazu = sha commita
   (przy niezacommitowanych zmianach `…-dirty-<czas>` i za każdym razem pełny upload obrazu).
2. Migracje wykonują się same przy starcie poda (`prisma migrate deploy` w `docker/entrypoint.sh`).
3. Strategia `Recreate` → **kilkanaście sekund przerwy** przy każdym wdrożeniu. Nie wdrażaj w chwili otwarcia zapisów.
4. Nieudana migracja = pod w pętli restartów, aplikacja leży (stary pod jest już wyłączony). Diagnoza: logi `-c app`.
5. Przed ryzykowną migracją (usuwanie kolumn, przekształcanie danych) — backup:
   `~/ozc-app/k8s/backup-now.sh przed-wdrozeniem`.
6. Wycofanie kodu: `sudo k3s kubectl -n ozc set image deploy/ozc-app app=ozc-app:<poprzedni-tag>` —
   **nie cofa migracji**; jeśli stary kod nie obsłuży nowego schematu, potrzebny `restore-k3s.sh`.

### Zmiany w zasobach Kubernetes (nowy serwis, wolumen, CronJob…)

1. Najpierw spec (`specs/features/08-deployment.md`) — zgodnie z `CLAUDE.md`.
2. Nowy plik w `deploy/k8s/` (bez `namespace:` — Kustomize ustawia `ozc`) i wpis w `resources:` w `kustomization.yaml`.
3. Podgląd lokalnie: `kubectl kustomize deploy/k8s`; wdrożenie: `./scripts/deploy-k3s.sh`.

| Sytuacja | Co zrobić |
|---|---|
| Obraz publiczny (np. `redis:7-alpine`) | nic — k3s pobierze go sam |
| Własny obraz | skrypt buduje tylko `ozc-app` — rozszerz `deploy-k3s.sh` albo przejdź na rejestr (GHCR) |
| Nowy sekret | **najpierw** dopisz do `~/ozc-app/secrets.env` na serwerze; w manifeście `secretKeyRef: {name: ozc-secrets, key: …}` |
| Zwykła konfiguracja | `configMapGenerator` w `kustomization.yaml` — zmiana = nowy hash nazwy = automatyczny restart podów |
| Zmiana tylko sekretów | Secret aktualizuje się przy wdrożeniu, ale pody trzeba zrestartować: `rollout restart deploy/ozc-app` |
| Trwałe dane | PVC z `storageClassName: local-path` + **dopisz wolumen do backupu** (CronJob obejmuje tylko bazę i uploady) |
| Usługa wewnętrzna | Service ClusterIP, adresowana po nazwie (np. `redis://ozc-redis:6379`), bez Ingressu |
| Nowa subdomena | rekord DNS w Cloudflare (proxied → `57.128.243.236`) + reguła w `ingress.yaml` |

> ⚠️ **`kubectl apply` nie usuwa zasobów**, które zniknęły z plików. Po usunięciu manifestu z repo skasuj zasób ręcznie:
> `sudo k3s kubectl -n ozc delete deploy/<nazwa> svc/<nazwa>`. Świadomie bez `apply --prune` — pomyłka w kustomizacji
> mogłaby usunąć bazę z danymi.

> ⚠️ **Nie usuwaj `~/ozc-app/secrets.env`.** Bez niego skrypt wygeneruje nowe hasło bazy i nadpisze Secret, a Postgres
> ma zapisane stare (w danych na PVC) → aplikacja straci połączenie z bazą.

### Operacje (na serwerze)

```bash
K="sudo k3s kubectl -n ozc"
$K get pods                                   # stan
$K logs deploy/ozc-app -c app -f              # logi aplikacji (-c caddy — logi proxy)
nano ~/ozc-app/secrets.env && $K create secret generic ozc-secrets --from-env-file=$HOME/ozc-app/secrets.env --dry-run=client -o yaml | sudo k3s kubectl apply -f - \
  && $K rollout restart deploy/ozc-app        # zmiana sekretów (np. SMTP)
~/ozc-app/k8s/backup-now.sh [etykieta]           # backup na żądanie (czeka na wynik, wypisuje pliki)
ls -lh /var/backups/ozc
FORCE=1 ~/ozc-app/k8s/restore-k3s.sh /var/backups/ozc/db-….dump /var/backups/ozc/uploads-….tar.gz   # odtworzenie
$K exec -it ozc-db-0 -- sh -c 'psql -U $POSTGRES_USER $POSTGRES_DB'   # konsola bazy
```

- Awaryjny admin: dopisz w `secrets.env` **nowy** `ADMIN_EMAIL` + `ADMIN_PASSWORD`, zaktualizuj Secret i zrestartuj deployment.
- Po restarcie serwera k3s sam podnosi pody (AC-OPS-031).
- Stare obrazy: `sudo k3s crictl images | grep ozc-app` → `sudo k3s crictl rmi <obraz>`.
- **Backup poza serwerem** (zalecane): skopiuj `/var/backups/ozc` np. `rsync`/`rclone` z cron hosta.

---

## B. Alternatywa: czysty VPS z Docker Compose

Dotyczy: REQ-OPS-001…010, AC-OPS-001…004. Docelowo: VPS 2 vCPU / 2–4 GB RAM, Ubuntu 24.04 lub Debian 12.

### 1. Przygotowanie serwera (jednorazowo)

```bash
# jako root / sudo
apt update && apt upgrade -y
curl -fsSL https://get.docker.com | sh                       # Docker + Compose plugin
ufw default deny incoming && ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp && ufw enable   # REQ-OPS-008
```

> Docker publikuje porty z pominięciem `ufw` — dlatego w `docker-compose.yml` **tylko Caddy** wystawia porty (80/443).
> Baza danych nie ma sekcji `ports` i jest dostępna wyłącznie w sieci wewnętrznej Compose.

Rekord DNS `A` (i ewentualnie `AAAA`) domeny musi wskazywać na IP serwera **przed** pierwszym startem (Caddy pobiera certyfikat Let's Encrypt).

### 2. Instalacja aplikacji (≤ 10 komend, AC-OPS-001)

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

### 3. Aktualizacja

```bash
cd /opt/ozc && git pull && docker compose up -d --build
# lub z obrazem z CI (REQ-OPS-009):  docker compose pull app && docker compose up -d
```

### 4. Backup i odtwarzanie (REQ-OPS-005, AC-OPS-002)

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

### 5. Test obciążeniowy (AC-OPS-004)

Z dowolnego komputera z Dockerem (nie z samego VPS):

```bash
docker run --rm -i -e BASE_URL=https://$DOMENA -e SLUG=ozc-2026 grafana/k6 run - < scripts/load/open-registration.js
```

Próg: p95 < 1 s, 0 % błędów 5xx. Wynik lokalny (8 CPU): p95 ≈ 45 ms, 0 błędów — na VPS 2 vCPU należy powtórzyć.

### 6. Lokalny test pełnego stosu (REQ-OPS-025)

```bash
cp .env.stack.example .env.stack        # gotowe wartości lokalne (DOMAIN=http://localhost)
docker compose --env-file .env.stack up -d --build
npx playwright test -c playwright.stack.config.ts      # test dymny: health, nagłówki, admin, upload przez Caddy
docker compose --env-file .env.stack down               # (-v usuwa też dane)
```

### 7. Monitoring (opcjonalnie, REQ-OPS-012)

Zewnętrzny ping `https://DOMENA/api/health` (np. UptimeRobot, Uptime Kuma) co 1–5 min.
