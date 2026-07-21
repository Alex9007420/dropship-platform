# dropship-platform

Monorepo for the AI-powered dropshipping operation. Deployed on the Feng
Technologies VM (`83.228.250.76`) under the shared `/srv` Caddy edge pattern.

## Apps

| App | Stack | Runtime | Public URL |
|---|---|---|---|
| [`dropship-app/`](dropship-app/) | Next.js 16 + Prisma/SQLite + Playwright | Docker (`edge` net) | https://dropshipping.fengtech.ch/dropshipping |
| **n8n** (service in `docker-compose.yml`) | Official `n8nio/n8n` image | Docker (`edge` net) | https://n8n.fengtech.ch |
| [`higgsfield-bridge-api/`](higgsfield-bridge-api/) | Express 5 (spawns host `claude` CLI + ffmpeg) | Native, PM2 | internal only (`:3456`) |

`dropship-app` and `n8n` share a single [`docker-compose.yml`](docker-compose.yml);
both join the external `edge` network and are reverse-proxied by the host Caddy
(`/srv/caddy/`), which terminates TLS (Let's Encrypt). Neither publishes a host port.
The bridge runs natively so it can use the logged-in `claude` CLI; n8n reaches it
at `host.docker.internal:3456`.

## Operate

```bash
cd /srv/apps/dropship-platform

docker compose up -d --build      # build + (re)start dropship-app and n8n
docker compose ps                 # status
docker compose logs -f dropship-app

pm2 restart higgsfield-bridge-api # restart the bridge
pm2 logs higgsfield-bridge-api
```

Caddy routes live in `/srv/caddy/sites/{dropshipping,n8n}.caddy`; after editing a
route: `docker compose -f /srv/caddy/docker-compose.yml exec caddy caddy reload --config /etc/caddy/Caddyfile`.

## Notes
- No `*.fengtech.ch` wildcard — each subdomain needs its own DNS A record → `83.228.250.76` (Infomaniak).
- Secrets: `dropship-app/.env` (gitignored); most API keys are entered in the app's Settings UI (stored in SQLite).
- The `n8n/` upstream clone is gitignored — deployment uses the official image, not a local build.
