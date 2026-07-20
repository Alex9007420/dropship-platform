@AGENTS.md

# DropShip Agent App

AI-first dropshipping pipeline dashboard. Next.js + Prisma/SQLite + Tailwind.

## Architecture
- **Frontend:** Next.js App Router (src/app/)
- **Database:** SQLite via Prisma (prisma/schema.prisma)
- **Styling:** Tailwind CSS, dark mode only
- **Agents:** Claude Agent SDK (Phase 1+)

## Key paths
- `src/app/page.tsx` — Pipeline board (kanban)
- `src/app/research/` — Product research agent UI
- `src/app/store-builder/` — Shopify store builder UI
- `src/app/ad-studio/` — Ad creative generation UI
- `src/app/performance/` — Campaign tracking dashboard
- `src/app/settings/` — API key management
- `src/lib/db.ts` — Prisma client singleton
- `prisma/schema.prisma` — Data model

## Commands
- `npm run dev` — dev server
- `npx prisma migrate dev` — apply schema changes
- `npx tsx prisma/seed.ts` — seed database
- `npx prisma studio` — visual DB browser

## Data model
4 tables: Store, Product, Creative, Campaign. See prisma/schema.prisma.

## Build phases
- Phase 0: Scaffold (done)
- Phase 1: Product Research agent + Meta Ad Library API
- Phase 2: Shopify integration + Store Builder agent
- Phase 3: Canva/ElevenLabs + Ad Studio agent
- Phase 4: Meta/TikTok Ads API + Performance dashboard
