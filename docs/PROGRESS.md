# Progress log

## AI provider: free Gemini option (2026-12-17) ✅

- `src/server/ai/providers.ts` (new): Gemini (`@google/genai`, JSON-schema structured output,
  output re-validated with Zod) and Claude behind one interface. Provider picked from the keys
  present, or forced with `AI_PROVIDER`; model via `AI_MODEL` (default `gemini-flash-latest`).
- Friendly errors: free quota used up (429), key rejected (400/401/403), blocked content, cut-off
  output, malformed output.
- `tests/ai-gemini.test.ts`: 8 tests with a simulated Google client. 33 tests total pass.
- Privacy note: on Gemini's **free** tier Google may use requests to improve its products. Fine for
  development; switch to a paid key (Gemini or Claude) before real users' data is processed.
- **Verified live (22:30):** real board generated for the 5-goal test account in ~90 s (538 input /
  3,288 output tokens, served by Gemini 3.6 Flash via `gemini-3.5-flash`). Plans were specific and
  safe: weight goal paced at ~0.35 kg/week with a doctor/dietitian note; savings goal with an
  adviser note; gender-neutral affirmations.
- Model choice self-corrects: tries `gemini-3.5-flash` → `gemini-3.8-flash` → `gemini-3.5-flash-lite`,
  skipping models that are missing or not free for the key, and remembers the one that works.
  2-minute timeout per call. (`gemini-flash-latest` and 2.5 models don't exist for new keys.)

## Phase 2 (revised) — AI vision board (2026-12-17) ✅

Changed after review: users shouldn't attach images or answer long questionnaires.

### Features
- **Simple goal entry** (`/vision`): every life area is a card with a one-line "add a goal" box,
  idea chips, and a list of goals (remove with ×). Custom areas still supported. The long form,
  guided "reflect deeper" questions and per-category pages were removed.
- **Create my vision board**: one Claude call (Opus 5.5, structured JSON output, refusal
  fallback) reads all goals and returns, per goal, a strategy, 3 first steps for this week,
  milestones across the year, a weekly habit, an affirmation, a safety note where relevant and
  image-search phrases; plus a board title, mantra and words. Progress screen while it runs.
- **Automatic images**: found via Pexels → Unsplash → Openverse (licensed APIs; Openverse needs
  no key). Pinterest is not used: it has no public search API and pins are others' copyrighted
  images. Search phrases are steered to healthy scenes (no scales, measurements or body close-ups).
- **Collage board** (`/vision/board`): dense mood-board grid mixing photos, affirmation tiles
  (serif / script / typewriter / spaced caps in Cherry Mocha tones) and the central mantra;
  hover shows goal + photo credit; "New pictures" (no AI cost), "Rebuild", "Print / save PDF";
  plan cards for each goal below; image credits footer.
- **Goal page**: inline rename, status, the plan (steps, habit, milestones timeline, caution),
  its pictures (remove / find new), delete. Board re-lays itself out when goals change.
- Safety: AI prompt forbids crash diets / extreme restriction, caps healthy weight change at
  0.25–1 kg/week, gender-neutral wording, "not professional advice" note on every plan.
  AI output for ids the user doesn't own is discarded. 20 AI requests/hour per user.

### Files
- New: `src/server/ai/client.ts`, `src/server/images.ts`, `src/server/vision/board.ts`,
  `src/app/(app)/vision/board/page.tsx`, `src/components/vision/{area-card,board-actions,collage,goal-detail}.tsx`,
  `tests/board.test.ts`, migration `20261217133957_image_source_openverse`
- Rewritten: `src/app/(app)/vision/page.tsx`, `src/app/(app)/vision/goals/[id]/page.tsx`, `src/server/vision/actions.ts`
- Removed: `src/app/(app)/vision/[slug]/*`, `src/components/vision/{goal-form,image-manager}.tsx`
- Dependency: `@anthropic-ai/sdk`

### Database
- `ImageSource` enum gains `OPENVERSE`. Plans are stored in `AiRecommendation`
  (`VISION_ANALYSIS` for the whole call, `GOAL_DECOMPOSITION` per goal; old ones `SUPERSEDED`),
  milestones in `Milestone`, the board in `VisionBoard` / `VisionBoardItem`.

### Tests
- 25 tests (7 new, AI simulated): plan/milestone/image/board creation, month clamping, step
  clipping, no duplicate pictures, cross-user AI output discarded, no AI call without goals,
  regeneration supersedes plans but keeps uploads, "New pictures" without AI, image API outage
  fallback, board rebuild after goal removal, title-only add/rename isolation.
- Browser: add goal (Enter), remove goal, "Create" without AI shows a clear message; board and
  goal page checked on desktop and phone using a preview board on the local test account
  (hand-written placeholder plans + real Openverse images).

### Known issues
- **AI not connected yet** → plans can't be generated until credentials are added
  (`ant auth login` for local dev, or `ANTHROPIC_API_KEY`). The real AI call is untested end-to-end.
- Openverse photos are hit-and-miss; add a free `PEXELS_API_KEY` for a Pinterest-like look.
- Images are hot-linked from the providers (as their terms require) and can disappear.

## Phase 2 — Vision Board inputs (2026-12-17) ✅

### Features completed
- **Vision overview** (`/vision`): the 7 life areas plus your own custom areas as editorial cards
  showing goal titles, priority flags, achieved state and an image mosaic; "Not started" cards
  show focus areas. Goal/area counts in the header.
- **Custom categories**: create your own area (private to you, gets the 7 guided questions);
  delete it together with its goals (two-step inline confirm). System areas can't be deleted.
- **Category page** (`/vision/[slug]`): focus-area chips that start a pre-filled goal, the
  7 guided questions, goal cards (image or monogram, priority, status, target date), empty state.
- **Goal editor** (`/vision/[slug]/new`, `/vision/goals/[id]`): title, description, target date,
  priority, current situation, desired outcome, motivation, the remaining guided questions
  ("Reflect deeper", optional), reference links. Validation errors keep everything typed.
- **Goal status**: active / achieved / paused / archived; permanent delete with inline confirm.
- **Images**: upload JPG/PNG/WebP/GIF (≤5 MB, 12 per goal; type detected from bytes), or add by link;
  remove images. Files are stored under the user's id and served only to their owner.
- **Onboarding**: "Continue to your lifestyle" appears once a goal exists and moves the
  journey from Dream → Define (dashboard updates).
- Account deletion now also removes the user's stored files.

### Files created / modified
- New: `src/lib/validation/vision.ts`, `src/server/storage.ts`, `src/server/vision/{service,actions}.ts`,
  `src/app/api/goals/[id]/images/route.ts`, `src/app/api/files/[...key]/route.ts`,
  `src/app/(app)/vision/{[slug]/page,[slug]/new/page,goals/[id]/page}.tsx`,
  `src/components/vision/{goal-form,image-manager,category-forms}.tsx`, `src/components/ui/confirm-action.tsx`,
  `tests/vision.test.ts`
- Modified: `src/app/(app)/vision/page.tsx`, `src/server/auth/service.ts` (file cleanup),
  `next.config.ts` (`allowedDevOrigins` for 127.0.0.1 in dev), `.gitignore` (`/.uploads`)

### Database changes
- None (Phase 1 schema already covered goals, images, uploads and custom categories).

### API endpoints / server actions
- `POST /api/goals/:id/images` — multipart upload (auth + same-host check, size/type validation).
- `GET /api/files/:userId/:file` — owner-only file serving (`private`, `nosniff`, CSP `default-src 'none'`).
- Server actions: `saveGoalAction`, `setGoalStatusAction`, `deleteGoalAction`, `addImageUrlAction`,
  `removeImageAction`, `createCategoryAction`, `deleteCategoryAction`, `continueToProfileAction`.

### Tests performed
- `npm test` — 18 tests (8 new): goal validation (dates, empty strings, `javascript:` links rejected),
  full goal CRUD + status, **cross-user isolation** for read/update/status/delete/images, custom
  category privacy + slug collisions + cascade, byte-level image detection (SVG-disguised-as-PNG
  rejected), upload storage/removal/account-deletion file cleanup, 12-image cap, onboarding gate.
- `npm run lint`, `npm run typecheck`, `npm run build` — clean.
- Browser: registered a test user → overview → category → focus chip pre-fills a goal → invalid link
  shows error and keeps all fields → goal saved → upload via API (201), fake PNG (415), someone
  else's goal (404), file served privately (200, `image/png`), other user's file path (404) →
  image added by link through the UI and rendered.

### Known issues / notes
- Image drag-to-reorder and the visual board itself arrive in Phase 4; AI coaching in Phase 3.
- Production storage (S3/R2 driver) is Phase 4; `STORAGE_DRIVER=s3` currently errors on purpose.
- Images added by link are hot-linked from the source site and can break if it removes them.
- The project folder moved to `Desktop/LIFE/lumina`; it is not a git repository yet.

### Run
```bash
cd lumina && npm install && npm run dev
```

## Phase 1 — Foundation (2026-12-17) ✅

### Features completed
- Next.js 16 / React 19 / TypeScript / Tailwind v4 project; Prisma 7 with the `pg` driver adapter.
- **Complete database schema** for every module (40 models: users, sessions, vision categories,
  goals, AI recommendations, boards, lifestyle/fitness/diet/medical profiles, nutrition plans,
  food items & logs, workout plans/sessions/logs, habits, schedules & blocks, daily tasks &
  completion history, progress metrics, reviews, period summaries, journal prompts & entries,
  reminders, notifications, AI chat, audit log, rate limits). Every user-owned table cascades on
  account deletion and is indexed by `userId` (+ date/status where queried).
- Seeds: 7 vision categories (focus areas + 7 guided questions each) and **50 journal prompts** in 12 themes.
- **Authentication & account management**: register, login, logout, forgot/reset password
  (hashed single-use 30-min tokens; reset signs out all devices), change password (signs out
  other devices), active-device list, sign out other devices, privacy settings, profile
  settings (name, time zone, planning year), permanent account deletion with password + "DELETE".
- Security: bcrypt (cost 12), DB sessions storing only SHA-256 of a 256-bit token,
  httpOnly/SameSite=Lax/Secure cookies, 30-day sliding expiry, Postgres-backed rate limiting
  (login per IP + per email, register, reset), constant-time-ish login for unknown emails,
  generic error messages, open-redirect-safe `next` param, audit log, validated env.
- Data Access Layer (`requireUser`) used by every page/action; `proxy.ts` does optimistic redirects only.
- **Cherry Mocha design system**: palette tokens, Fraunces (serif headings) + Manrope (body),
  paper grain, cards, buttons, fields, toggles, form messages, motion with reduced-motion support.
- App shell: desktop sidebar + mobile bottom nav (Today · Vision · Lifestyle · Planner · Journal),
  landing page, auth split layout, dashboard with onboarding journey, loading/error/404 states.
- Section pages show real data where it exists (categories, all 50 prompts, year grid) and an
  honest "In development · Phase N" panel — no fake buttons.

### Files created / modified
- `prisma/schema.prisma`, `prisma/migrations/*_init`, `prisma/seed.ts`, `prisma/seed-data.ts`, `prisma.config.ts`
- `src/server/{db,env,mail}.ts`, `src/server/auth/{crypto,session,dal,service,actions,rate-limit}.ts`
- `src/proxy.ts`, `src/app/api/auth/signout/route.ts`
- `src/lib/{cn.ts,validation/auth.ts}`
- `src/components/{brand.tsx,ui/button.tsx,ui/field.tsx,shell/nav.tsx,shell/page-header.tsx,auth/auth-forms.tsx,settings/settings-forms.tsx}`
- `src/app/{layout,page,not-found}.tsx`, `src/app/globals.css`
- `src/app/(auth)/{layout,login,register,forgot-password,reset-password}`
- `src/app/(app)/{layout,loading,error,home,vision,profile,planner,journal,settings}`
- `tests/auth.test.ts`, `vitest.config.mts`, `scripts/prepare-test-db.ts`
- `.env.example`, `README.md`, `docs/ARCHITECTURE.md`, `docs/PROGRESS.md`, `next.config.ts`, `.gitignore`

### Database changes
- Migration `init` (all tables, enums, indexes). Seed data loaded.

### API endpoints / server actions
- Server actions (`src/server/auth/actions.ts`): `registerAction`, `loginAction`, `logoutAction`,
  `forgotPasswordAction`, `resetPasswordAction`, `updateAccountAction`, `updatePrivacyAction`,
  `changePasswordAction`, `signOutEverywhereAction`, `deleteAccountAction`.
- Route handler: `GET /api/auth/signout` (clears stale/expired session cookies).

### Tests performed
- `npm test` — 10 integration tests against a real Postgres test DB: validation, hashing,
  duplicate email, login success/failure (generic error), reset token hashing / single use /
  expiry / session revocation, change password, cascade deletion + cross-user isolation, rate limit.
- `npm run lint`, `npm run typecheck`, `npm run build` — clean.
- Manual browser run: register (with validation errors) → dashboard/vision/journal/settings
  (desktop + mobile) → save privacy → logout → protected route redirects → wrong password →
  login returns to `next` page → setting persisted → forgot/reset via console email →
  login with new password → delete account (DB confirmed empty; seeds intact).

### Known issues / notes
- Pages use `export const instant = false` (Next 16 Cache Components) — fully server-rendered per
  request. Moving session reads behind `<Suspense>` for instant navigation is a later optimisation.
- Email change and email verification are not implemented yet.
- `GET /api/auth/signout` is a GET (used for stale-cookie cleanup); a cross-site link could sign a user out (low impact).
- In dev mode the first redirect after deleting an account took ~25 s while Turbopack compiled
  the landing page; the DB delete itself takes ~36 ms. Re-check in a production build.
- Storage object cleanup on account deletion arrives with uploads (Phase 4).

### Run
```bash
npm install && npx prisma migrate deploy && npm run db:seed && npm run dev
```
