
#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

COMPOSE="docker compose -f compose.production.yml"

# Check required files
[ -f .env ] || {
  echo "ERROR: .env not found"
  exit 1
}

[ -f compose.production.yml ] || {
  echo "ERROR: compose.production.yml not found"
  exit 1
}

TAG="$(git rev-parse --short HEAD)"
echo "==> deploying $TAG"

# Create backup directory
mkdir -p backups

# Backup database before deployment
if $COMPOSE ps --status running --services 2>/dev/null | grep -qx db; then
  echo "==> backup before deploy"

  BACKUP="backups/pre-deploy-$(date +%Y%m%d-%H%M%S)-$TAG.sql.gz"
  TEMP_BACKUP="${BACKUP}.tmp"

  if ! $COMPOSE exec -T db sh -c \
    'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' \
    | gzip > "$TEMP_BACKUP"; then
    rm -f "$TEMP_BACKUP"
    echo "ERROR: database backup failed" >&2
    exit 1
  fi

  mv "$TEMP_BACKUP" "$BACKUP"

  # Keep the 10 newest backups
  ls -1t backups/pre-deploy-*.sql.gz | tail -n +11 | xargs -r rm --
fi

# Start/update services using existing images
echo "==> starting services"
$COMPOSE up -d --no-build --pull never --remove-orphans

# Read web port from .env
WEB_PORT="$(grep -E '^WEB_PORT=' .env | tail -n1 | cut -d= -f2- || true)"
WEB_PORT="${WEB_PORT:-80}"

# Wait for application health
echo "==> waiting for the app"

for _ in $(seq 1 40); do
  if curl -fsS "http://127.0.0.1:${WEB_PORT}/api/health" >/dev/null 2>&1; then
    echo "==> healthy"
    exit 0
  fi

  sleep 3
done

# Show diagnostic information if deployment fails
echo "ERROR: the app did not become healthy" >&2

$COMPOSE ps
$COMPOSE logs --tail=80 migrate api web

exit 1
