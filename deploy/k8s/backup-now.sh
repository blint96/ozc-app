#!/bin/sh
# REQ-OPS-037: backup na żądanie — uruchamia job z CronJoba ozc-backup, czeka na wynik
# i pokazuje utworzone pliki w /var/backups/ozc. Uruchamiany na serwerze:
#   ~/ozc-app/k8s/backup-now.sh [etykieta]      # np. przed-wdrozeniem
set -eu

NS=ozc
BACKUP_DIR=/var/backups/ozc
TIMEOUT="${TIMEOUT:-600}"   # sekundy

K="sudo k3s kubectl -n $NS"

LABEL=$(printf '%s' "${1:-reczny}" | tr 'A-Z_' 'a-z-' | tr -cd 'a-z0-9-')
JOB="backup-${LABEL}-$(date +%Y%m%d-%H%M%S)"
# Nazwa joba w k8s: maks. 63 znaki, nie może kończyć się myślnikiem
JOB=$(printf '%s' "$JOB" | cut -c1-63 | sed 's/-*$//')

echo ">> Tworzę job $JOB"
$K create job --from=cronjob/ozc-backup "$JOB"

echo ">> Czekam na zakończenie (maks. ${TIMEOUT}s)..."
elapsed=0
while :; do
  ok=$($K get job "$JOB" -o jsonpath='{.status.succeeded}' 2>/dev/null || true)
  failed=$($K get job "$JOB" -o jsonpath='{.status.conditions[?(@.type=="Failed")].status}' 2>/dev/null || true)
  if [ "${ok:-0}" -ge 1 ] 2>/dev/null; then
    echo ">> Backup zakończony sukcesem"
    break
  fi
  if [ "$failed" = "True" ]; then
    echo "!! Backup NIEUDANY. Logi:" >&2
    $K logs "job/$JOB" --all-containers --tail=50 >&2 || true
    exit 1
  fi
  if [ "$elapsed" -ge "$TIMEOUT" ]; then
    echo "!! Przekroczono czas oczekiwania. Sprawdź: $K describe job/$JOB" >&2
    exit 1
  fi
  sleep 5
  elapsed=$((elapsed + 5))
done

echo ">> Logi joba:"
$K logs "job/$JOB" --tail=20 || true

DB=$(ls -t "$BACKUP_DIR"/db-*.dump 2>/dev/null | head -n 1)
UP=$(ls -t "$BACKUP_DIR"/uploads-*.tar.gz 2>/dev/null | head -n 1)
echo
echo "Baza:    $DB"
echo "Uploady: $UP"
echo
echo "Pobranie na swój komputer:"
echo "  rsync -avz $(whoami)@$(hostname -f):$BACKUP_DIR/ ~/ozc-backups/"
echo "Odtworzenie:"
echo "  FORCE=1 ~/ozc-app/k8s/restore-k3s.sh $DB $UP"
echo
echo "Ręcznie uruchomionych jobów CronJob nie sprząta — usuń starsze: $K delete job <nazwa>"
