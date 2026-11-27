#!/usr/bin/env bash
# REQ-OPS-005 / AC-OPS-002: odtworzenie bazy i uploadów z backupu.
# Użycie:  ./scripts/restore.sh backups/db-2026-06-01_033000.dump backups/uploads-2026-06-01_033000.tar.gz
# UWAGA: nadpisuje bieżące dane (baza i uploady)!
set -euo pipefail
cd "$(dirname "$0")/.."

DB_DUMP="${1:?Podaj plik db-*.dump}"
UPLOADS_TAR="${2:-}"
ENV_FILE="${ENV_FILE:-.env}"
COMPOSE=(docker compose --env-file "$ENV_FILE")
set -a; [ -f "$ENV_FILE" ] && . "$ENV_FILE"; set +a
PGUSER="${POSTGRES_USER:-ozc}"
PGDB="${POSTGRES_DB:-ozc}"

if [ "${FORCE:-}" != "1" ]; then
  read -r -p "To nadpisze bazę '$PGDB' i uploady. Kontynuować? [tak/N] " ans
  [ "$ans" = "tak" ] || { echo "Przerwano."; exit 1; }
fi

echo "1/4 Start bazy…"
"${COMPOSE[@]}" up -d db
until "${COMPOSE[@]}" exec -T db pg_isready -U "$PGUSER" -d "$PGDB" >/dev/null 2>&1; do sleep 1; done

echo "2/4 Zatrzymanie aplikacji…"
"${COMPOSE[@]}" stop app caddy >/dev/null 2>&1 || true

echo "3/4 Odtwarzanie bazy z $DB_DUMP…"
"${COMPOSE[@]}" exec -T db psql -U "$PGUSER" -d "$PGDB" -v ON_ERROR_STOP=1 -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;" >/dev/null
"${COMPOSE[@]}" exec -T db pg_restore -U "$PGUSER" -d "$PGDB" --no-owner --exit-on-error < "$DB_DUMP"

if [ -n "$UPLOADS_TAR" ]; then
  echo "4/4 Odtwarzanie uploadów z $UPLOADS_TAR…"
  "${COMPOSE[@]}" run --rm -T --no-deps --entrypoint sh app -c "rm -rf /data/uploads/* && tar -C /data -xzf -" < "$UPLOADS_TAR"
else
  echo "4/4 (pominięto uploady — nie podano archiwum)"
fi

"${COMPOSE[@]}" up -d
echo "Gotowe. Sprawdź: curl -s http://localhost/api/health (lub https://DOMENA/api/health)"
