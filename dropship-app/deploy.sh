#!/usr/bin/env bash
set -e

APP_DIR="/home/azureuser/dropship-platform/dropship-app"
PORT=4000

cd "$APP_DIR"

echo "Building..."
npm run build

# Kill all processes on this port
echo "Stopping existing server..."
fuser -k 4000/tcp 2>/dev/null || true
# Wait until port is actually free
for i in {1..10}; do
  if ! fuser $PORT/tcp >/dev/null 2>&1; then break; fi
  sleep 1
done

echo "Starting server on port $PORT..."
nohup npm exec next start -- -p "$PORT" > /tmp/dropship-next.log 2>&1 &
echo "Started with PID $!"

# Wait for it to be ready
for i in {1..10}; do
  if curl -s -o /dev/null -w "" "http://localhost:$PORT/dropshipping" 2>/dev/null; then
    echo "Server is up."
    exit 0
  fi
  sleep 1
done

echo "Warning: server did not respond within 10s. Check /tmp/dropship-next.log"
exit 1
