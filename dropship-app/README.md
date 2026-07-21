# dropship-app

AI-first dropshipping pipeline dashboard: product research, Shopify store builder,
ad studio, and performance tracking. **Live:** https://dropshipping.fengtech.ch/dropshipping

## Stack
- **Next.js 16** (App Router, `src/app/`), React 19, Tailwind — `basePath: /dropshipping`
- **Prisma 7 + SQLite** via `better-sqlite3` (`src/lib/db.ts`, schema in `prisma/`)
- **Playwright** (Chromium) for runtime competitor/store scraping

## Local dev
```bash
npm install
npx prisma migrate dev        # create/upgrade dev.db
npm run dev                   # http://localhost:3000/dropshipping
```
Config lives in `.env` (see below) and, at runtime, the Settings UI (keys → DB).

## Deployment (this VM)
Containerized via [`Dockerfile`](Dockerfile) (Microsoft Playwright base image so
Chromium is present). Part of the monorepo [`../docker-compose.yml`](../docker-compose.yml)
on the `edge` network; Caddy serves it at `dropshipping.fengtech.ch`.

```bash
./deploy.sh                   # rebuild + restart just this container
# or: cd .. && docker compose up -d --build dropship-app
```

`docker-entrypoint.sh` runs `prisma migrate deploy` then `next start -p 3000` on boot.

### Persistence & the SQLite path gotcha
`src/lib/db.ts` opens `<cwd>/dev.db` (= `/app/dev.db`) and **ignores `DATABASE_URL`
at runtime** — that var is only for the Prisma CLI. The entrypoint symlinks
`/app/dev.db → /data/dev.db` so both agree. Volumes:
- `dropship_db` → `/data` (the SQLite file)
- `dropship_media` → `/app/data` (uploaded images/videos)

### Environment (`.env`, gitignored)
Server-side vars read from `process.env`: `SHOPIFY_SHOP`, `SHOPIFY_CLIENT_ID`,
`SHOPIFY_CLIENT_SECRET`, `OPENAI_API_KEY`, `ELEVENLABS_API_KEY`, `GEMINI_API_KEY`,
`SERPAPI_KEY`, `GOOGLE_SEARCH_API_KEY`, `GOOGLE_SEARCH_CX`, `META_GRAPH_API_TOKEN`,
`META_AD_LIBRARY_TOKEN`. Most other provider keys are managed in the Settings UI.
Shopify OAuth URLs are set in `shopify.app.toml` (must match the Partner dashboard).
