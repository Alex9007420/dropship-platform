# higgsfield-bridge-api

Internal bridge that lets **n8n** drive **Higgsfield** media generation. It exposes
a small HTTP API and fulfils requests by spawning the host `claude` CLI (with
Higgsfield MCP tools) and stitching video with `ffmpeg`. No public ingress.

## Runtime (this VM)
Runs **natively under PM2** as user `ubuntu` (needs the logged-in `claude` CLI and
`ffmpeg` on the host — containerizing would mean baking in CLI auth). Listens on
`:3456`; the n8n container reaches it via `host.docker.internal:3456` (allowed by a
ufw rule for the `edge` subnet).

```bash
# start (first time)
PORT=3456 DRY_RUN=true pm2 start server.js --name higgsfield-bridge-api --time && pm2 save
# manage
pm2 restart higgsfield-bridge-api
pm2 logs higgsfield-bridge-api
curl -s http://127.0.0.1:3456/health          # {"ok":true,"dryRun":...}
```

### DRY_RUN
Defaults to **`true`** (mock responses, no credits spent). To go live, restart with
`DRY_RUN=false … pm2 restart higgsfield-bridge-api --update-env`, then `pm2 save`.
⚠️ Live mode spawns the `claude` CLI on the host and consumes Higgsfield credits.

## API
| Method | Route | Purpose |
|---|---|---|
| GET | `/health` | Liveness + dry-run flag + active job count |
| POST | `/generate` | Start a Higgsfield generation job |
| GET | `/status/:jobId` | Poll job status |
| POST | `/stitch` | ffmpeg-concat clips into one video |
| GET | `/files/:id/:filename` | Fetch a produced file |

Max 3 concurrent jobs; 120s CLI timeout. `higgsfield-bridge-api.service` is a
systemd alternative to PM2 (patched for this VM's user/paths, but PM2 is the
active runtime).
