#!/usr/bin/env bash
set -euo pipefail

SERVICE_NAME="higgsfield-bridge-api"
SERVICE_FILE="$(cd "$(dirname "$0")" && pwd)/${SERVICE_NAME}.service"
SYSTEMD_LINK="/etc/systemd/system/${SERVICE_NAME}.service"

echo "=== Deploying ${SERVICE_NAME} ==="

# 1. Install dependencies
echo "Installing dependencies..."
cd "$(dirname "$0")"
npm install --production

# 2. Install systemd service
if [ ! -L "$SYSTEMD_LINK" ]; then
  echo "Installing systemd service..."
  sudo ln -s "$SERVICE_FILE" "$SYSTEMD_LINK"
  sudo systemctl daemon-reload
  sudo systemctl enable "$SERVICE_NAME"
else
  echo "Service already installed, reloading..."
  sudo systemctl daemon-reload
fi

# 3. Restart service
echo "Starting service..."
sudo systemctl restart "$SERVICE_NAME"
sleep 1

# 4. Check status
if sudo systemctl is-active --quiet "$SERVICE_NAME"; then
  echo ""
  echo "=== Done! ==="
  echo "${SERVICE_NAME} is running (DRY_RUN mode by default)"
  echo ""
  echo "Health check:"
  curl -s http://127.0.0.1:3456/health
  echo ""
  echo ""
  echo "Useful commands:"
  echo "  sudo systemctl status ${SERVICE_NAME}    # Check status"
  echo "  sudo journalctl -fu ${SERVICE_NAME}      # View logs"
  echo "  sudo systemctl restart ${SERVICE_NAME}   # Restart"
  echo ""
  echo "To switch to live mode:"
  echo "  Edit ${SERVICE_FILE} and set DRY_RUN=false"
  echo "  Then: sudo systemctl restart ${SERVICE_NAME}"
else
  echo "ERROR: Service failed to start"
  sudo journalctl -u "$SERVICE_NAME" --no-pager -n 10
  exit 1
fi
