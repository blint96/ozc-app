#!/usr/bin/env bash
# REQ-OPS-005: codzienny backup bazy (pg_dump) i uploadów, rotacja 14 dni, opcjonalnie rclone.
# Użycie (z katalogu projektu na serwerze):  ./scripts/backup.sh
# Cron (codziennie 3:30):  30 3 * * * cd /opt/ozc && ./scripts/backup.sh >> backups/backup.log 2>&1
set -euo pipefail
cd "$(dirname "$0")/.."

BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
ENV_FILE="${ENV_FILE:-.env}"
COMPOSE=(docker compose --env-file "$ENV_FILE")
STAMP="$(date +%Y-%m-%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

# zmienne z .env (POSTGRES_USER/DB, RCLONE_REMOTE)
set -a; [ -f "$ENV_FILE" ] && . "$ENV_FILE"; set +a
PGUSER="${POSTGRES_USER:-ozc}"
PGDB="${POSTGRES_DB:-ozc}"

echo "[$(date -Is)] backup start → $BACKUP_DIR/$STAMP"
"${COMPOSE[@]}" exec -T db pg_dump -U "$PGUSER" -d "$PGDB" -Fc --no-owner > "$BACKUP_DIR/db-$STAMP.dump"
# uploady: archiwum z wolumenu przez kontener app (ma wolumen pod /data/uploads)
"${COMPOSE[@]}" exec -T app tar -C /data -czf - uploads > "$BACKUP_DIR/uploads-$STAMP.tar.gz"

# kontrola: dump nie może być pusty
[ -s "$BACKUP_DIR/db-$STAMP.dump" ] || { echo "BŁĄD: pusty dump bazy"; exit 1; }

# rotacja
find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'db-*.dump' -o -name 'uploads-*.tar.gz' \) -mtime +"$KEEP_DAYS" -delete

# opcjonalny upload na zewnętrzny storage (np. RCLONE_REMOTE=b2:ozc-backup)
if [ -n "${RCLONE_REMOTE:-}" ] && command -v rclone >/dev/null; then
  rclone copy "$BACKUP_DIR" "$RCLONE_REMOTE" --include "*-$STAMP.*"
fi
echo "[$(date -Is)] backup OK: db-$STAMP.dump ($(du -h "$BACKUP_DIR/db-$STAMP.dump" | cut -f1)), uploads-$STAMP.tar.gz ($(du -h "$BACKUP_DIR/uploads-$STAMP.tar.gz" | cut -f1))"
