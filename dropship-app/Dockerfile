# syntax=docker/dockerfile:1

# Single-stage build on Microsoft's Playwright image so Chromium + all system
# deps are present for the runtime scrape routes (competitors/store scraping).
# Base bundles Node 20 + build tools, so better-sqlite3 installs cleanly.
FROM mcr.microsoft.com/playwright:v1.59.1-noble

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# --- deps (cached on package manifests) ---
COPY package.json package-lock.json ./
RUN npm ci

# --- app source + build ---
COPY . .
RUN npx prisma generate && npm run build

EXPOSE 3000
ENTRYPOINT ["./docker-entrypoint.sh"]
