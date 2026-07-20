#!/usr/bin/env bash
set -e

# The app (src/lib/db.ts) opens the SQLite file at <cwd>/dev.db == /app/dev.db,
# while the Prisma CLI uses DATABASE_URL. Point both at the persisted /data volume
# by symlinking /app/dev.db -> /data/dev.db so migrations and the app share one file.
mkdir -p /data
ln -sf /data/dev.db /app/dev.db

# Apply migrations (creates /data/dev.db on first boot). DATABASE_URL is set in compose.
echo "Running prisma migrate deploy..."
npx prisma migrate deploy

echo "Starting Next.js on port ${PORT:-3000}..."
exec npx next start -p "${PORT:-3000}"
