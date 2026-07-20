# Dropship Platform

Monorepo for the AI-powered dropshipping business. Two apps share business context but build independently.

## Apps

### dropship-app/
AI-first dropshipping pipeline dashboard. Next.js + Prisma/SQLite + Tailwind.
See `dropship-app/CLAUDE.md` for app-specific details.

### n8n/
Workflow automation engine (upstream clone from n8n-io/n8n).
Used for orchestrating automations across the dropshipping pipeline.
See `n8n/` for its own docs and build instructions.

## Shared context
- Business knowledge lives in the Obsidian vault (managed via the secondbrain app on this VM)
- Both apps serve the same dropshipping operation
- n8n handles workflow automation; dropship-app is the main dashboard and agent UI
