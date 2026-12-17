# Lumina

**Dream → Define → Plan → Execute → Reflect → Grow.**
An AI-powered life-planning platform: vision board, lifestyle profile, personalised roadmap,
daily planner with a 365-day tracker, and a private journal.

- Architecture & phased plan: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Progress log (per phase): [docs/PROGRESS.md](docs/PROGRESS.md)
- Design system: **Cherry Mocha** — tokens in [src/app/globals.css](src/app/globals.css)

## Stack
Next.js 16 (App Router, React 19, TypeScript) · Tailwind CSS v4 · PostgreSQL · Prisma 7 ·
Zod · first-party session auth · Anthropic Claude (server-side) · Vitest.

## Run locally

Requirements: Node 20+ and PostgreSQL 15+.

```bash
npm install                    # also runs `prisma generate`
cp .env.example .env           # set DATABASE_URL
npx prisma migrate deploy      # create tables
npm run db:seed                # 7 vision categories + 50 journal prompts
npm run dev                    # http://localhost:3000
```

### Dedicated local Postgres (optional, no password needed)
If you have PostgreSQL binaries but don't want to touch your main server, run a private cluster
on port 5433 inside the project (git-ignored `.devdb/`):

```bash
initdb -D .devdb -U lumina -A trust -E UTF8
pg_ctl -D .devdb -o "-p 5433" -l .devdb/server.log start
createdb -h localhost -p 5433 -U lumina lumina
createdb -h localhost -p 5433 -U lumina lumina_test
```
Stop it with `pg_ctl -D .devdb stop`.

### Password reset emails in development
`MAIL_DRIVER=console` prints the email (with the reset link) to the dev-server log.

## Scripts
| Command | Purpose |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm test` | Vitest integration tests (needs `npm run db:test:prepare` once) |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm run db:migrate` | Create + apply a migration in development |
| `npm run db:seed` | Seed categories and prompts |
