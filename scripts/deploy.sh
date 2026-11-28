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

# Validate Docker Compose configuration
$COMPOSE config -q

# Build API and Web images on the VPS
echo "==> building Docker images"
$COMPOSE build api web

# Start database
echo "==> starting database"
$COMPOSE up -d db

DB_CID="$($COMPOSE ps -q db)"

if [ -z "$DB_CID" ]; then
  echo "ERROR: database container not found"
  exit 1
fi

# Wait for database health
echo "==> waiting for database"

DB_READY=false

for _ in $(seq 1 30); do
  DB_STATUS="$(docker inspect --format '{{.State.Health.Status}}' "$DB_CID")"

  if [ "$DB_STATUS" = "healthy" ]; then
    DB_READY=true
    break
  fi

  if [ "$DB_STATUS" = "unhealthy" ]; then
    break
  fi

  sleep 2
done

if [ "$DB_READY" != true ]; then
  echo "ERROR: database is not healthy" >&2
  $COMPOSE logs --tail=80 db
  exit 1
fi

# Backup database before migration
echo "==> creating database backup"

mkdir -p backups

BACKUP="backups/pre-deploy-$(date +%Y%m%d-%H%M%S)-$TAG.sql.gz"
TEMP_BACKUP="${BACKUP}.tmp"

if ! $COMPOSE exec -T db sh -c \
  'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' \
  | gzip > "$TEMP_BACKUP"; then
  rm -f "$TEMP_BACKUP"
  echo "ERROR: database backup failed" >&2
  exit 1
fi

# Verify backup before keeping it
if [ ! -s "$TEMP_BACKUP" ] || ! gzip -t "$TEMP_BACKUP"; then
  rm -f "$TEMP_BACKUP"
  echo "ERROR: database backup is invalid" >&2
  exit 1
fi

mv "$TEMP_BACKUP" "$BACKUP"

echo "==> backup created: $BACKUP"

# Keep the 10 newest backups
ls -1t backups/pre-deploy-*.sql.gz | tail -n +11 | xargs -r rm --

# Start migration, API and Web
echo "==> starting application services"

if ! $COMPOSE up -d --no-build --pull never --remove-orphans; then
  echo "ERROR: compose deployment failed" >&2
  $COMPOSE ps
  $COMPOSE logs --tail=80 migrate api web
  exit 1
fi

# Wait for application health
echo "==> waiting for the app"

API_CID="$($COMPOSE ps -q api)"
WEB_CID="$($COMPOSE ps -q web)"

if [ -z "$API_CID" ] || [ -z "$WEB_CID" ]; then
  echo "ERROR: application containers not found" >&2
  $COMPOSE ps
  exit 1
fi

for _ in $(seq 1 40); do
  API_STATUS="$(docker inspect --format '{{.State.Health.Status}}' "$API_CID")"
  WEB_STATUS="$(docker inspect --format '{{.State.Health.Status}}' "$WEB_CID")"

  if [ "$API_STATUS" = "healthy" ] && [ "$WEB_STATUS" = "healthy" ]; then
    echo "==> deployment successful"
    exit 0
  fi

  if [ "$API_STATUS" = "unhealthy" ] || [ "$WEB_STATUS" = "unhealthy" ]; then
    break
  fi

  sleep 3
done

# Show diagnostic information if deployment fails
echo "ERROR: the app did not become healthy" >&2

$COMPOSE ps
$COMPOSE logs --tail=80 migrate api web

exit 1
