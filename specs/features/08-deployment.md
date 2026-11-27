# 08 — Środowisko lokalne, wdrożenie na VPS, operacje

**Status:** In progress (lokalnie zrealizowane; VPS — po decyzji Q12) · **Obszar:** `OPS`

> **Etap obecny: praca lokalna.** Domena i VPS odłożone (open-questions Q12). Wymagania
> lokalne (REQ-OPS-020+) są MUST teraz; wymagania VPS realizujemy w etapie M-VPS, ale architektura
> od początku jest pod nie przygotowana (Docker, env, wolumeny).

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

## Kryteria akceptacji

- **AC-OPS-010** — *Given* świeżo sklonowane repo i zainstalowany Docker + Node 22, *When* deweloper wykona kroki z README (≤ 5 komend), *Then* aplikacja działa na `localhost:3000` z danymi demo i można zalogować się jako admin i jako uczestnik.
- **AC-OPS-011** — *Given* działające środowisko, *When* uruchomimy `npm run db:reset`, *Then* baza wraca do stanu z seeda.

- **AC-OPS-001** — *Given* świeży VPS z Dockerem i domeną wskazującą na jego IP, *When* admin wykona kroki z `docs/deploy.md` (≤ 10 komend), *Then* aplikacja działa pod `https://DOMAIN` z ważnym certyfikatem.
- **AC-OPS-002** — *Given* backup z dnia D, *When* uruchomimy `restore.sh` na nowym serwerze, *Then* odtworzone są wszystkie wydarzenia, rezerwacje, głosy i zdjęcia.
- **AC-OPS-003** — *Given* restart VPS, *When* system wstanie, *Then* wszystkie kontenery startują automatycznie (`restart: unless-stopped`).
- **AC-OPS-004** — *Given* VPS 2 vCPU / 2 GB, *When* 300 użytkowników otworzy mapę w ciągu minuty od otwarcia zapisów, *Then* p95 czasu odpowiedzi < 1 s, brak błędów 5xx (test k6).
