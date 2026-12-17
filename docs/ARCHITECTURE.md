# Lumina — Architecture & Implementation Plan

> **DREAM → DEFINE → PLAN → EXECUTE → REFLECT → GROW**
> Lumina turns a person's yearly aspirations into an AI-assisted roadmap, a realistic daily
> schedule, a 365-day task calendar, progress insight and a private journal.

## 1. System overview

```
 Browser / Android (Capacitor WebView)
        │  HTTPS (httpOnly session cookie)
        ▼
 Next.js 16 (App Router, React 19, TypeScript, Tailwind v4)
  ├─ Server Components  – read data through the DAL (src/server/*)
  ├─ Server Actions     – form mutations (auth, profile, goals, tasks…)
  ├─ Route Handlers     – /api/* JSON endpoints (AI, uploads, food search, export, mobile)
  └─ proxy.ts           – optimistic auth redirects only (real checks in the DAL)
        │
        ├─ Prisma 7 + @prisma/adapter-pg ──► PostgreSQL
        ├─ AI service (src/server/ai/*)  ──► Anthropic Claude API (server-side only)
        ├─ Image service                 ──► Unsplash / Pexels search, S3-compatible storage
        ├─ Food service                  ──► USDA FoodData Central + Open Food Facts
        └─ Mail service                  ──► Resend (console driver in development)
```

### Key principles
- **Ownership everywhere.** Every user-owned row carries `userId`; every query in the data
  access layer (DAL) is scoped by the session user. No endpoint accepts a `userId` from the client.
- **Server-only secrets.** API keys live in environment variables read only by modules marked
  `import "server-only"`. Nothing secret is ever bundled to the client.
- **Structured AI.** Every AI feature has a prompt template + a Zod schema. Responses are
  validated before they are stored or rendered; invalid output is retried, then surfaced as an error.
- **Human in the loop.** AI output is stored as a `AiRecommendation` with status
  `PENDING → APPROVED | REJECTED | EDITED`. Only approved items feed the roadmap / planner.
- **Privacy by default.** Journal content is never sent to AI unless the user enables
  `journalAiEnabled` in privacy settings *and* triggers an analysis explicitly.
- **Honest metrics.** Task completion %, habit consistency and measurable goal progress are
  three separate numbers and are never conflated.

## 2. Technology choices (evaluated December 2026)

| Concern | Choice | Why / cost |
|---|---|---|
| Framework | Next.js 16 App Router | One deployable for UI + API, server actions, streaming |
| DB | PostgreSQL (Neon / Supabase / RDS in prod; local cluster in dev) | Relational data, JSONB for AI payloads; generous free tiers |
| ORM | Prisma 7 (`prisma-client` generator + `@prisma/adapter-pg`) | Typed queries, migrations |
| Auth | First-party: bcrypt password hashes, DB-backed sessions (SHA-256 hashed tokens in httpOnly cookies), hashed single-use reset tokens | No vendor lock-in, works identically in the Capacitor app, easy account deletion |
| Validation | Zod 4 | Shared between forms, actions, API and AI schemas |
| AI | Anthropic Claude (`claude-opus-5-5` default, `AI_MODEL` env override) via `@anthropic-ai/sdk`, structured outputs | Strong planning/reasoning, JSON-schema constrained output |
| Images | Unsplash API (search by goal keywords, attribution stored) with Pexels fallback; user uploads | Free tiers; relevant results instead of random stock |
| Storage | S3-compatible (Cloudflare R2 recommended — no egress fees); local `public/uploads` driver in dev | Pluggable `StorageDriver` interface |
| Food data | USDA FoodData Central (free key) + Open Food Facts (free) + user custom foods | Broad coverage incl. Indian foods via OFF |
| Email | Resend (3k/month free) ; console driver in dev | Password reset, reminders |
| Tests | Vitest (unit/integration against `lumina_test` DB); Playwright for E2E (Phase 7) | |
| Mobile | Capacitor 7 Android shell pointing at the deployed web app + push notifications plugin | Web app stays the single source of truth |

## 3. Module map

| # | Module | Main routes | Server modules |
|---|---|---|---|
| A | Auth & account | `/register`, `/login`, `/forgot-password`, `/reset-password`, `/settings` | `server/auth/*` |
| B | Vision Board | `/vision`, `/vision/[category]`, `/vision/board` | `server/vision/*`, `server/ai/vision.ts`, `server/images/*` |
| C | Lifestyle Profile | `/profile` (tabbed sub-sections A–F) | `server/profile/*` |
| D | Roadmap, Nutrition, Workouts | `/roadmap`, `/nutrition`, `/workouts` | `server/roadmap/*`, `server/nutrition/*`, `server/fitness/*` |
| E | Planner & Tracker | `/planner`, `/planner/[date]`, `/progress` | `server/planner/*`, `server/progress/*` |
| F | Journal | `/journal`, `/journal/new`, `/journal/[id]` | `server/journal/*` |
| G | AI assistant | `/assistant` + floating panel | `server/ai/chat.ts` |

## 4. Data model (see `prisma/schema.prisma`)

Core entities: `User`, `Session`, `PasswordResetToken`, `PrivacySettings`,
`VisionCategory` (7 seeded system categories), `Goal`, `GoalImage`, `AiRecommendation`,
`Milestone`, `VisionBoard`, `VisionBoardItem`, `LifestyleProfile`, `FixedCommitment`,
`FitnessProfile`, `DietaryProfile`, `MedicalInfo` (optional, separately consented),
`NutritionPlan`, `FoodItem`, `FoodLog`, `WorkoutPlan`, `WorkoutSession`, `WorkoutLog`,
`Habit`, `DailySchedule`, `ScheduleBlock`, `DailyTask`, `TaskCompletion`, `ProgressMetric`,
`MetricEntry`, `DailyReview`, `PeriodSummary`, `JournalPrompt` (50 seeded),
`JournalEntry`, `Reminder`, `Notification`, `ChatThread`, `ChatMessage`, `AuditLog`.

All user-owned tables: `userId` FK with `onDelete: Cascade` (account deletion removes everything),
composite indexes on `(userId, date)` / `(userId, status)` where queried.

## 5. AI service design

```
src/server/ai/
  client.ts        – Anthropic client (server-only), model + effort config, retries, logging
  run.ts           – runStructured(feature, schema, prompt): parse → validate → log usage
  context.ts       – builds compact user context (approved goals, profile, recent progress)
  prompts/*.ts     – one template per feature (vision, roadmap, nutrition, workout,
                     schedule, progress, review, adjust, chat, journal)
  schemas/*.ts     – Zod schemas = contract with the UI
```
Every call is recorded in `AiRecommendation` (input snapshot, output JSON, model, tokens).
Health/nutrition prompts carry a fixed safety preamble: general wellness only, no diagnosis,
no crash diets (calorie floors enforced in code as well as in the prompt), consult a professional
for medical conditions.

## 6. Planner generation algorithm (hybrid)
1. **Deterministic skeleton** from the lifestyle profile: sleep, meals, fixed commitments,
   commute, workouts, buffers — computed in code so the schedule is always feasible.
2. **AI fill**: approved goal habits are placed into free windows respecting preferred
   productivity hours, break frequency and leisure needs (≥15% unscheduled buffer).
3. **Validation**: no overlaps, inside wake/sleep window, daily load cap; violations are
   repaired in code.
4. **365-day expansion**: recurring habits (rules: daily / weekdays / N×week / progression)
   materialise `DailyTask` rows lazily per week, so edits to the plan propagate forward.

## 7. Security checklist
- bcrypt (cost 12) password hashing; rate-limited login/reset; generic error messages.
- Session token = 32 random bytes; only its SHA-256 is stored; cookie `httpOnly; Secure; SameSite=Lax`.
- Sessions expire after 30 days, rolling renewal; logout and password change revoke sessions.
- Server actions are CSRF-protected by Next.js origin checks; route handlers verify origin.
- All input validated with Zod; Prisma parameterises SQL.
- Upload type/size checks; images re-served from storage with user-scoped keys.
- Account deletion: cascades all rows + storage objects.

## 8. Phased delivery

| Phase | Scope | Status |
|---|---|---|
| 0 | Architecture & plan (this document) | ✅ |
| 1 | Foundation: scaffold, full DB schema + migrations + seeds, auth (register/login/logout/reset/delete), DAL, app shell + nav + design system, onboarding routing | ✅ (see PROGRESS.md) |
| 2 | Vision Board: simple goal entry per area, AI plan per goal, auto-found images, collage board, onboarding step 1 | ✅ (revised: pulls in AI gateway from 3 and the collage from 4) |
| 3 | Vision Coach refinements (edit/approve/reject plans, per-goal regenerate) + AI chat assistant | ⏳ |
| 4 | Board extras: magazine/minimal layouts, themes, drag-rearrange, PNG export, S3/R2 storage | ⏳ |
| 5 | Lifestyle profile (A–F, commitments, weekly variants) + roadmap, nutrition plan & food log, workout plan & logs | ⏳ |
| 6 | Daily schedule generator, 365-day task calendar, completion tracking, progress & goal proximity, reviews & summaries, adaptive adjustments | ⏳ |
| 7 | Journal (50 prompts, free writing, drafts, search, tags, reminders, opt-in AI) | ⏳ |
| 8 | Notifications/reminders, E2E tests, accessibility & performance pass, deployment config, Capacitor Android shell | ⏳ |


## AI policy (decided 2026-12-17)

- **AI provider is swappable.** All calls go through `src/server/ai/client.ts` → `providers.ts`.
  Development uses a free Gemini key (`GEMINI_API_KEY`); Claude (`ANTHROPIC_API_KEY`) can be switched
  on with `AI_PROVIDER`. Outputs are always validated against a Zod schema and stored in `AiRecommendation`.
- **Rules first.** AI is used only where it adds real value: goal plans, the year roadmap, schedule
  fitting/adjustment, meal and workout plan generation, weekly/monthly reflections, opt-in journal
  insights and chat. Everything else is deterministic: calorie/macro targets (Mifflin–St Jeor + activity
  factor), food values (USDA / Open Food Facts), streaks and progress %, reminders, journal prompts,
  board layout and image search, and day-to-day schedules generated from a weekly template.
- **Every AI feature must degrade gracefully** when no key is set (clear message; nothing breaks).
