#!/usr/bin/env bash
set -e

# dropship-app now runs as a Docker container in the monorepo compose stack
# (see ../docker-compose.yml). This helper rebuilds and restarts just this service.
# Public URL: https://dropshipping.fengtech.ch/dropshipping (routed by the /srv Caddy edge).

COMPOSE_DIR="/srv/apps/dropship-platform"

cd "$COMPOSE_DIR"
echo "Rebuilding dropship-app container..."
docker compose up -d --build dropship-app

echo "Waiting for health..."
for i in {1..30}; do
  status=$(docker inspect -f '{{.State.Health.Status}}' dropship-app 2>/dev/null || echo "starting")
  if [ "$status" = "healthy" ]; then
    echo "dropship-app is healthy."
    exit 0
  fi
  sleep 3
done

echo "Warning: container did not report healthy in time. Check: docker logs dropship-app"
exit 1
