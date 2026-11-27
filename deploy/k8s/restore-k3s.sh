#!/usr/bin/env bash
# REQ-OPS-037 / AC-OPS-002: odtworzenie bazy i uploadów z backupu — uruchamiać NA SERWERZE.
#   ~/ozc-app/k8s/restore-k3s.sh /var/backups/ozc/db-RRRR-MM-DD_HHMMSS.dump [/var/backups/ozc/uploads-….tar.gz]
# UWAGA: nadpisuje bieżące dane!
set -euo pipefail
DB_DUMP="${1:?Podaj plik db-*.dump}"
UPLOADS_TAR="${2:-}"
K="sudo k3s kubectl -n ozc"

if [ "${FORCE:-}" != "1" ]; then
  read -r -p "To nadpisze bazę i uploady w namespace ozc. Kontynuować? [tak/N] " ans
  [ "$ans" = "tak" ] || { echo "Przerwano."; exit 1; }
fi

echo "1/4 Zatrzymanie aplikacji…"
$K scale deployment/ozc-app --replicas=0
$K wait --for=delete pod -l app=ozc-app --timeout=120s || true

echo "2/4 Odtwarzanie bazy z $DB_DUMP…"
$K exec -i ozc-db-0 -- sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"' >/dev/null
sudo cat "$DB_DUMP" | $K exec -i ozc-db-0 -- sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --exit-on-error'

if [ -n "$UPLOADS_TAR" ]; then
  echo "3/4 Odtwarzanie uploadów z $UPLOADS_TAR…"
  $K delete pod ozc-restore --ignore-not-found >/dev/null
  $K run ozc-restore --image=busybox:1.36 --restart=Never \
    --overrides='{"spec":{"containers":[{"name":"r","image":"busybox:1.36","command":["sleep","600"],"volumeMounts":[{"name":"u","mountPath":"/data/uploads"}]}],"volumes":[{"name":"u","persistentVolumeClaim":{"claimName":"ozc-uploads"}}]}}' >/dev/null
  $K wait --for=condition=Ready pod/ozc-restore --timeout=120s
  sudo cat "$UPLOADS_TAR" | $K exec -i ozc-restore -- sh -c 'rm -rf /data/uploads/* && tar -C /data -xzf -'
  $K delete pod ozc-restore --wait=false >/dev/null
else
  echo "3/4 (pominięto uploady — nie podano archiwum)"
fi

echo "4/4 Start aplikacji…"
$K scale deployment/ozc-app --replicas=1
$K rollout status deployment/ozc-app --timeout=300s
echo "Gotowe. Sprawdź: curl -s https://czegokolwiek.pl/api/health"
