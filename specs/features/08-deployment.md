# 08 — Środowisko lokalne, wdrożenie na VPS, operacje

**Status:** In progress (lokalnie zrealizowane; produkcja na k3s — REQ-OPS-030+, Q12 rozstrzygnięte) · **Obszar:** `OPS`

> **Produkcja:** istniejący serwer z k3s, domena `czegokolwiek.pl` za Cloudflare (Q12). Wymagania
> REQ-OPS-030+ opisują wariant k3s i mają pierwszeństwo przed REQ-OPS-001/004/005/008 tam, gdzie
> te zakładają Docker Compose; stos Compose (`docker-compose.yml`) zostaje do testów lokalnych (REQ-OPS-025)
> i jako wariant dla czystego VPS.

## Wymagania — środowisko lokalne

| ID | Prio | Wymaganie |
|---|---|---|
| REQ-OPS-020 | MUST | `docker compose -f docker-compose.dev.yml up -d` uruchamia zależności: Postgres 16 (port 5432 na localhost) i Mailpit (podgląd e-maili, UI na :8025). |
| REQ-OPS-021 | MUST | Aplikacja lokalnie: `npm install && npm run db:migrate && npm run seed && npm run dev` → działa pod `http://localhost:3000` z hot reload. |
| REQ-OPS-022 | MUST | `.env.example` z działającymi wartościami lokalnymi (kopiuj → `.env` i gotowe); uploady w `./data/uploads` (w `.gitignore`), serwowane przez Next.js w dev. |
| REQ-OPS-023 | MUST | Seed tworzy: admina (`admin@ozc.local` / hasło z `.env`), kilku uczestników z nickami, wydarzenie z mapą demo, ~15 domków, ~10 aut ze zdjęciami, 4 kategorie. `npm run db:reset` czyści i seeduje od nowa. |
| REQ-OPS-024 | MUST | Testy integracyjne używają osobnej bazy (`ozc_test`) w tym samym kontenerze Postgresa; `npm test` sam ją migruje. |
| REQ-OPS-025 | SHOULD | Pełny stos produkcyjny do sprawdzenia lokalnie: `docker compose up` (app + db + caddy) pod `http://localhost` — ten sam obraz, który trafi na VPS. |

## Wymagania — VPS (etap M-VPS)

| ID | Prio | Wymaganie |
|---|---|---|
| REQ-OPS-001 | MUST | Całość uruchamiana `docker compose up -d` na czystym VPS (Ubuntu 24.04 / Debian 12) z Dockerem. Usługi: `app` (Next.js standalone), `db` (Postgres 16), `caddy` (reverse proxy + automatyczny HTTPS). |
| REQ-OPS-002 | MUST | Konfiguracja w `.env` (szablon `.env.example`): `DOMAIN`, `DATABASE_URL`, `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NICK` (tylko do pierwszego startu), `UPLOAD_DIR`, `MAX_UPLOAD_MB`, opcjonalnie `SMTP_*`. |
| REQ-OPS-003 | MUST | Migracje bazy uruchamiane automatycznie przy starcie kontenera `app` (`prisma migrate deploy`). |
| REQ-OPS-004 | MUST | Trwałe wolumeny: `pgdata`, `uploads`, `caddy_data` (certyfikaty). |
| REQ-OPS-005 | MUST | Backup: codzienny `pg_dump` + archiwum `uploads`, rotacja 14 dni lokalnie; skrypt `scripts/backup.sh` + opcjonalny upload na zewnętrzny storage (rclone). Udokumentowana i **przetestowana** procedura `scripts/restore.sh`. |
| REQ-OPS-006 | MUST | Endpoint `GET /api/health` (sprawdza połączenie z bazą) — używany przez healthcheck Dockera. |
| REQ-OPS-007 | MUST | Obrazy uploadów serwowane z nagłówkami cache (`Cache-Control: public, max-age=31536000, immutable`, nazwy plików z hashem). |
| REQ-OPS-008 | MUST | Port bazy niewystawiony na zewnątrz; firewall (ufw) tylko 22/80/443 — opisane w `docs/deploy.md`. |
| REQ-OPS-009 | SHOULD | CI (GitHub Actions): lint, typecheck, testy, build obrazu i push do GHCR; deploy = `docker compose pull && up -d` (skrypt lub ręcznie przez SSH). |
| REQ-OPS-010 | SHOULD | Logi aplikacji w formacie JSON na stdout; rotacja logów Dockera skonfigurowana. |
| REQ-OPS-012 | COULD | Monitoring uptime (np. Uptime Kuma / zewnętrzny ping `/api/health`). |

## Wymagania — produkcja na k3s (czegokolwiek.pl)

| ID | Prio | Wymaganie |
|---|---|---|
| REQ-OPS-030 | MUST | Aplikacja działa na istniejącym k3s w osobnym namespace `ozc`, bez zmian w zasobach innych namespace'ów i w konfiguracji Traefika. Manifesty (Kustomize) w `deploy/k8s/`, bez sekretów. |
| REQ-OPS-031 | MUST | Ruch: Cloudflare (TLS na brzegu, tryb Full/Automatic) → Traefik (Ingress dla hosta `czegokolwiek.pl`) → Service `ozc-app` → pod. |
| REQ-OPS-032 | MUST | Pod aplikacji = kontener `app` (ten sam obraz co w Compose) + sidecar Caddy na porcie 8080 bez TLS, z konfiguracją równoważną `Caddyfile` (nagłówki bezpieczeństwa, limit 80 MB, `/uploads` z wolumenu z cache immutable — REQ-OPS-007). |
| REQ-OPS-033 | MUST | Adres klienta dla rate-limitu = nagłówek `CF-Connecting-IP` (Caddy przekazuje go jako `X-Forwarded-For`); bez tego wszyscy użytkownicy dzieliliby jeden limit. |
| REQ-OPS-034 | MUST | Postgres 16 jako StatefulSet (1 replika) z PVC `local-path`; Service tylko wewnątrz klastra (ClusterIP — odpowiednik REQ-OPS-008). Uploady na osobnym PVC. Deployment aplikacji: 1 replika, strategia `Recreate` (wolumen RWO). |
| REQ-OPS-035 | MUST | Sekrety (`POSTGRES_PASSWORD`, `DATABASE_URL`, `ADMIN_*`, `SMTP_*`) wyłącznie w pliku `~/ozc-app/secrets.env` (chmod 600) na serwerze, z którego powstaje Secret `ozc-secrets`; w repo tylko szablon. |
| REQ-OPS-036 | MUST | Wdrożenie jedną komendą z komputera dewelopera: `scripts/deploy-k3s.sh` — build obrazu (tag = sha commita), import do containerd k3s przez SSH, `kubectl apply -k`, oczekiwanie na rollout i sprawdzenie `/api/health`. |
| REQ-OPS-037 | MUST | Backup: CronJob codziennie 3:30 (czas serwera) — `pg_dump -Fc` + archiwum uploadów do `/var/backups/ozc` na hoście, rotacja 14 dni. Backup na żądanie: `deploy/k8s/backup-now.sh` (uruchamia job z tego CronJoba, czeka na wynik, wypisuje pliki). Odtworzenie: `deploy/k8s/restore-k3s.sh` uruchamiany na serwerze. |
| REQ-OPS-038 | SHOULD | Limity zasobów podów (requests/limits), żeby aplikacja nie zagłodziła innych usług na serwerze. |

**Znane ograniczenie (REQ-OPS-033):** origin jest osiągalny także z pominięciem Cloudflare (Traefik na publicznym IP,
`externalTrafficPolicy: Cluster` ukrywa źródłowy adres), więc nagłówek `CF-Connecting-IP` da się podrobić, omijając CF.
Daje to najwyżej obejście rate-limitu (tak jak rotacja adresów IP). Pełne domknięcie (allowlista adresów Cloudflare)
wymagałoby zmian w Traefiku współdzielonym z inną aplikacją — poza zakresem.

- **AC-OPS-030** — *Given* serwer z k3s i plik `secrets.env`, *When* deweloper uruchomi `scripts/deploy-k3s.sh`, *Then* `https://czegokolwiek.pl/api/health` zwraca `{"ok":true,"db":true}`, a aplikacje w innych namespace'ach działają bez zmian.
- **AC-OPS-031** — *Given* restart serwera, *When* k3s wstanie, *Then* pody `ozc` startują automatycznie z zachowanymi danymi (PVC).
- **AC-OPS-032** — *Given* żądanie przez Cloudflare, *When* aplikacja odczyta adres klienta, *Then* jest to publiczny adres użytkownika (`CF-Connecting-IP`), a nie adres z sieci klastra.

## Kryteria akceptacji

- **AC-OPS-010** — *Given* świeżo sklonowane repo i zainstalowany Docker + Node 22, *When* deweloper wykona kroki z README (≤ 5 komend), *Then* aplikacja działa na `localhost:3000` z danymi demo i można zalogować się jako admin i jako uczestnik.
- **AC-OPS-011** — *Given* działające środowisko, *When* uruchomimy `npm run db:reset`, *Then* baza wraca do stanu z seeda.

- **AC-OPS-001** — *Given* świeży VPS z Dockerem i domeną wskazującą na jego IP, *When* admin wykona kroki z `docs/deploy.md` (≤ 10 komend), *Then* aplikacja działa pod `https://DOMAIN` z ważnym certyfikatem.
- **AC-OPS-002** — *Given* backup z dnia D, *When* uruchomimy `restore.sh` na nowym serwerze, *Then* odtworzone są wszystkie wydarzenia, rezerwacje, głosy i zdjęcia.
- **AC-OPS-003** — *Given* restart VPS, *When* system wstanie, *Then* wszystkie kontenery startują automatycznie (`restart: unless-stopped`).
- **AC-OPS-004** — *Given* VPS 2 vCPU / 2 GB, *When* 300 użytkowników otworzy mapę w ciągu minuty od otwarcia zapisów, *Then* p95 czasu odpowiedzi < 1 s, brak błędów 5xx (test k6).
