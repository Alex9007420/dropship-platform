#!/usr/bin/env bash
set -euo pipefail

DOMAIN="n8n.fengtech.ch"
N8N_PORT=5678
CONTAINER_NAME="n8n"
VOLUME_NAME="n8n_data"

echo "=== n8n Deploy Script ==="

# 1. Create Docker volume if needed
if ! sudo docker volume inspect "$VOLUME_NAME" &>/dev/null; then
  echo "Creating Docker volume: $VOLUME_NAME"
  sudo docker volume create "$VOLUME_NAME"
fi

# 2. Stop existing container if running
if sudo docker ps -a --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
  echo "Stopping existing n8n container..."
  sudo docker stop "$CONTAINER_NAME" 2>/dev/null || true
  sudo docker rm "$CONTAINER_NAME" 2>/dev/null || true
fi

# 3. Start n8n container
echo "Starting n8n container..."
sudo docker run -d \
  --name "$CONTAINER_NAME" \
  --restart unless-stopped \
  --add-host=host.docker.internal:host-gateway \
  -p 127.0.0.1:${N8N_PORT}:5678 \
  -v ${VOLUME_NAME}:/home/node/.n8n \
  -e N8N_HOST="$DOMAIN" \
  -e N8N_PROTOCOL=https \
  -e WEBHOOK_URL="https://${DOMAIN}/" \
  docker.n8n.io/n8nio/n8n

# 4. Set up nginx reverse proxy
NGINX_CONF="/etc/nginx/sites-available/n8n"
echo "Configuring nginx..."
sudo tee "$NGINX_CONF" > /dev/null <<NGINX
server {
    server_name ${DOMAIN};
    client_max_body_size 50m;

    location / {
        proxy_pass http://127.0.0.1:${N8N_PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_buffering off;
        proxy_cache off;
    }

    listen 80;
}
NGINX

# 5. Enable site
if [ ! -L /etc/nginx/sites-enabled/n8n ]; then
  sudo ln -s "$NGINX_CONF" /etc/nginx/sites-enabled/n8n
fi

# 6. Test and reload nginx
sudo nginx -t
sudo systemctl reload nginx

# 7. Get SSL certificate
echo "Requesting SSL certificate..."
sudo certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --redirect -m admin@fengtech.ch

echo ""
echo "=== Done! ==="
echo "n8n is running at https://${DOMAIN}"
echo ""
echo "Useful commands:"
echo "  docker logs -f n8n        # View logs"
echo "  docker restart n8n        # Restart"
echo "  docker stop n8n           # Stop"
