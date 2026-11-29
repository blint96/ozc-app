#!/usr/bin/env bash
# REQ-OPS-036: wdrożenie na k3s jedną komendą (z komputera dewelopera).
#   ./scripts/deploy-k3s.sh                 # build + import obrazu + apply + rollout + health
#   OZC_SSH=debian@host ./scripts/deploy-k3s.sh
# Wymaga: docker lokalnie, ssh z kluczem do serwera, sudo bez hasła na serwerze.
set -euo pipefail
cd "$(dirname "$0")/.."

SSH_HOST="${OZC_SSH:-debian@cli.cykfood.com}"
REMOTE_DIR="${OZC_REMOTE_DIR:-ozc-app}"   # względem $HOME na serwerze
DOMAIN="${OZC_DOMAIN:-czegokolwiek.pl}"

TAG="$(git rev-parse --short=12 HEAD)"
if [ -n "$(git status --porcelain -- . ':!specs' ':!docs' ':!SUMMARY.md' ':!README.md')" ]; then
  TAG="$TAG-dirty-$(date +%Y%m%d%H%M%S)"
  echo "UWAGA: niezacommitowane zmiany — obraz otagowany jako $TAG"
fi
IMAGE="ozc-app:$TAG"
ssh_() { ssh -o BatchMode=yes "$SSH_HOST" "$@"; }

echo "==> 1/5 Build $IMAGE"
docker build -t "$IMAGE" .

echo "==> 2/5 Import obrazu do containerd k3s"
if ssh_ "sudo k3s ctr -n k8s.io images ls -q | grep -qx 'docker.io/library/$IMAGE'"; then
  echo "    obraz już jest na serwerze"
else
  docker save "$IMAGE" | gzip -1 | ssh_ "gunzip | sudo k3s ctr -n k8s.io images import -"
fi

echo "==> 3/5 Manifesty → ~/$REMOTE_DIR/k8s"
tar -C deploy/k8s -czf - . | ssh_ "rm -rf ~/$REMOTE_DIR/k8s && mkdir -p ~/$REMOTE_DIR/k8s && tar -C ~/$REMOTE_DIR/k8s -xzf - && chmod +x ~/$REMOTE_DIR/k8s/restore-k3s.sh ~/$REMOTE_DIR/k8s/backup-now.sh"

echo "==> 4/5 Sekrety + apply"
ssh_ "TAG='$TAG' REMOTE_DIR='$REMOTE_DIR' bash -s" <<'REMOTE'
set -euo pipefail
cd ~/"$REMOTE_DIR"
K="sudo k3s kubectl"
# REQ-OPS-035: sekrety tylko na serwerze; przy pierwszym wdrożeniu generowane losowo
if [ ! -f secrets.env ]; then
  umask 077
  PG_PASS="$(openssl rand -hex 24)"
  ADMIN_PASS="$(openssl rand -base64 18 | tr -d '/+=' | cut -c1-20)"
  sed -e "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$PG_PASS|" \
      -e "s|^DATABASE_URL=.*|DATABASE_URL=postgresql://ozc:$PG_PASS@ozc-db:5432/ozc|" \
      -e "s|^ADMIN_PASSWORD=.*|ADMIN_PASSWORD=$ADMIN_PASS|" \
      k8s/secrets.env.example > secrets.env
  echo "    UTWORZONO ~/$REMOTE_DIR/secrets.env"
  echo "    >>> Hasło pierwszego admina ($(grep ^ADMIN_EMAIL= secrets.env | cut -d= -f2)): $ADMIN_PASS"
  echo "    >>> Zapisz je teraz — po zalogowaniu zmień w profilu i usuń ADMIN_PASSWORD z secrets.env."
fi
chmod 600 secrets.env
$K apply -f k8s/namespace.yaml >/dev/null
$K -n ozc create secret generic ozc-secrets --from-env-file=secrets.env --dry-run=client -o yaml | $K apply -f -
sed -i "s|newTag: .*|newTag: \"$TAG\"|" k8s/kustomization.yaml
$K apply -k k8s
$K -n ozc rollout status statefulset/ozc-db --timeout=180s
$K -n ozc rollout status deployment/ozc-app --timeout=300s
REMOTE

echo "==> 5/5 Health"
for i in $(seq 1 20); do
  if curl -fsS -m 10 "https://$DOMAIN/api/health"; then echo; echo "OK: https://$DOMAIN ($IMAGE)"; exit 0; fi
  sleep 3
done
echo "BŁĄD: https://$DOMAIN/api/health nie odpowiada. Logi: ssh $SSH_HOST sudo k3s kubectl -n ozc logs deploy/ozc-app -c app" >&2
exit 1
