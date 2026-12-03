#!/usr/bin/env bash
# Spins up an isolated Docker stack, runs Cypress, then tears it down.
set -euo pipefail

cd "$(dirname "$0")/../../.."
COMPOSE_FILE="$PWD/frontend/test/e2e/docker-compose.e2e.yml"
PROJECT="office-trackr-e2e-$(date +%s)-$$"
compose=(docker compose --project-name "$PROJECT" -f "$COMPOSE_FILE")

cleanup() {
  echo "Tearing down e2e Docker stack..."
  "${compose[@]}" down -v --remove-orphans
  for service in backend frontend frontend-railway; do
    image="${PROJECT}-${service}:latest"
    if docker image inspect "$image" >/dev/null 2>&1; then
      docker image rm "$image"
    fi
  done
}
trap cleanup EXIT

echo "Starting e2e Docker stack..."
"${compose[@]}" up -d --build

port=$("${compose[@]}" port frontend 80)
base_url="http://$port"
echo "Waiting for the frontend and backend..."
ready=false
for _ in $(seq 1 60); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$base_url/api/auth/login" || true)
  if [ "$code" = "404" ]; then
    ready=true
    break
  fi
  sleep 1
done
if [ "$ready" != true ]; then
  echo "Timed out waiting for the frontend proxy and backend" >&2
  "${compose[@]}" logs
  exit 1
fi

railway_port=$("${compose[@]}" port frontend-railway 80)
railway_url="http://$railway_port/api/events"
for _ in $(seq 1 100); do
  code=$(curl -s -o /dev/null -w '%{http_code}' \
    -H 'X-Real-IP: 198.51.100.10' -H 'X-Forwarded-For: 203.0.113.1' "$railway_url")
  if [ "$code" != "401" ]; then
    echo "Expected client requests through Railway proxy to return 401, got $code" >&2
    exit 1
  fi
done
code=$(curl -s -o /dev/null -w '%{http_code}' \
  -H 'X-Real-IP: 198.51.100.10' -H 'X-Forwarded-For: 203.0.113.2' "$railway_url")
if [ "$code" != "429" ]; then
  echo "Expected a changed X-Forwarded-For not to bypass the rate limit, got $code" >&2
  exit 1
fi
code=$(curl -s -o /dev/null -w '%{http_code}' \
  -H 'X-Real-IP: 198.51.100.11' -H 'X-Forwarded-For: 203.0.113.1' "$railway_url")
if [ "$code" != "401" ]; then
  echo "Expected a different client IP to have its own rate limit, got $code" >&2
  exit 1
fi
code=$(curl -s -o /dev/null -w '%{http_code}' "$railway_url")
if [ "$code" != "503" ]; then
  echo "Expected a missing Railway client IP to be rejected, got $code" >&2
  exit 1
fi

cd frontend
./node_modules/.bin/cypress run --config "baseUrl=$base_url" "$@"
