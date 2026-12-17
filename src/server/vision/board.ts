import "server-only";
import { z } from "zod";
import { db } from "@/server/db";
import { generateStructured } from "@/server/ai/client";
import { searchImages, trackUse, type FoundImage } from "@/server/images";
import type { Prisma } from "@/generated/prisma/client";
import { VisionError } from "./service";

/**
 * AI vision board: one model call turns the user's goals into a plan per goal plus board
 * copy and image-search phrases; then stock images are found and a collage is laid out.
 */

const MAX_GOALS = 30;
const AUTO_SOURCES = ["PEXELS", "UNSPLASH", "OPENVERSE"] as const;

// Kept free of length/size constraints (structured outputs support a subset of JSON Schema);
// sizes are enforced by `clean*` below instead.
export const boardPlanSchema = z.object({
  board: z.object({
    title: z.string().describe("Board title, 2–5 words, e.g. 'My 2027' or 'The year I bloom'"),
    mantra: z.string().describe("Central first-person statement, at most 9 words, e.g. 'I am creating the life of my dreams'"),
    words: z.array(z.string()).describe("5 short uplifting words or two-word phrases drawn from the goals, lowercase, e.g. 'consistency', 'calm mornings'"),
  }),
  goals: z.array(
    z.object({
      goalId: z.string().describe("The id given for the goal, copied exactly"),
      summary: z.string().describe("One or two sentences: the realistic strategy for this goal"),
      firstSteps: z.array(z.string()).describe("3 small, concrete actions to take in the next 7 days"),
      milestones: z
        .array(z.object({ title: z.string(), month: z.number().describe("Target month number in the plan year, 1–12") }))
        .describe("3 or 4 milestones spread across the year, in order"),
      weeklyHabit: z.string().describe("One sustainable recurring habit with a frequency, e.g. 'Practise 20 minutes, 5 days a week'"),
      affirmation: z.string().describe("Short first-person, present-tense affirmation for the board, at most 6 words"),
      imageQueries: z
        .array(z.string())
        .describe("2 stock-photo search phrases of 2–4 words that show the lifestyle, activity, place or object of this goal achieved"),
      caution: z.string().nullable().describe("A brief safety note when the goal touches health, money or risk; otherwise null"),
    }),
  ),
});
export type BoardPlan = z.infer<typeof boardPlanSchema>;
export type GoalPlan = BoardPlan["goals"][number];

const SYSTEM = `You are Lumina's vision coach. You turn a person's goals for the year into a clear, realistic plan and words for a mood-board-style vision board.

Principles:
- Be warm, specific and practical. Plans must fit a busy life: small steps, sustainable habits, steady progress.
- Keep the person's goal as they wrote it; do not change what they want.
- Health and body goals: give safe, evidence-informed guidance only. Never suggest crash diets, extreme calorie restriction, fasting for weight loss, or rapid weight loss; healthy weight change is roughly 0.25–1 kg per week. Focus on habits (movement, sleep, balanced meals), not appearance. Add a caution suggesting a doctor or qualified professional where appropriate. You are not a medical, financial or legal professional and must not present advice as such.
- Never shame the person or imply worth depends on achievement.
- Image search phrases describe aspirational but healthy scenes: activities, places, food, objects, moods (e.g. "morning yoga sunlight", "colourful smoothie bowl", "cozy reading nook"). Never body measurements, weighing scales, tape measures, before/after bodies, or close-ups of body parts. Avoid gendered or stereotyped imagery and text overlays.
- Affirmations and words are inclusive and gender-neutral (no "girl", "queen", "boss babe").
- Write in British-neutral English unless the goals are clearly written in another language; then use that language.

Return one entry in "goals" for every goal provided, using its exact id.`;

function clip(s: string, max: number) {
  const t = s.trim().replace(/\s+/g, " ");
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

function cleanPlan(plan: GoalPlan): GoalPlan {
  return {
    goalId: plan.goalId,
    summary: clip(plan.summary, 400),
    firstSteps: plan.firstSteps.map((s) => clip(s, 200)).filter(Boolean).slice(0, 4),
    milestones: plan.milestones
      .filter((m) => m.title.trim())
      .slice(0, 5)
      .map((m) => ({ title: clip(m.title, 160), month: Math.min(12, Math.max(1, Math.round(m.month))) })),
    weeklyHabit: clip(plan.weeklyHabit, 200),
    affirmation: clip(plan.affirmation, 60),
    imageQueries: plan.imageQueries.map((q) => clip(q, 60)).filter(Boolean).slice(0, 3),
    caution: plan.caution ? clip(plan.caution, 300) : null,
  };
}

async function loadGoals(userId: string, year: number) {
  return db.goal.findMany({
    where: { userId, year, status: { not: "ARCHIVED" } },
    orderBy: [{ category: { sortOrder: "asc" } }, { createdAt: "asc" }],
    take: MAX_GOALS,
    select: { id: true, title: true, status: true, category: { select: { name: true, slug: true } } },
  });
}

/** Runs `fn` over items with limited parallelism (be polite to image APIs). */
async function pool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

async function findGoalImages(queries: string[], page: number, seen: Set<string>): Promise<FoundImage[]> {
  const picked: FoundImage[] = [];
  for (const q of queries) {
    for (const img of await searchImages(q, 4, page)) {
      if (picked.length < 2 && !seen.has(img.url)) {
        seen.add(img.url);
        picked.push(img);
      }
    }
    if (picked.length >= 2) break;
  }
  return picked;
}

/** Replaces the goals' auto-found images (never the user's own uploads). */
async function saveImages(goalImages: Map<string, FoundImage[]>) {
  const goalIds = [...goalImages.keys()];
  await db.$transaction([
    db.goalImage.deleteMany({ where: { goalId: { in: goalIds }, source: { in: [...AUTO_SOURCES] } } }),
    db.goalImage.createMany({
      data: goalIds.flatMap((goalId) =>
        goalImages.get(goalId)!.map((img) => ({ goalId, url: img.url, source: img.source, alt: img.alt, attribution: img.attribution })),
      ),
    }),
  ]);
  trackUse([...goalImages.values()].flat());
}

/** Generates plans, images and the board for all of the user's current goals. */
export async function generateVisionBoard(userId: string, year: number) {
  const goals = await loadGoals(userId, year);
  if (goals.length === 0) throw new VisionError("Add at least one goal first");

  const list = goals.map((g) => `- id: ${g.id} | area: ${g.category.name} | goal: ${g.title}`).join("\n");
  const { output, model } = await generateStructured({
    userId,
    feature: "VISION_ANALYSIS",
    system: SYSTEM,
    prompt: `Plan year: ${year}.\n\nMy goals:\n${list}`,
    schema: boardPlanSchema,
    effort: "medium",
    input: { year, goalIds: goals.map((g) => g.id) },
  });

  const owned = new Set(goals.map((g) => g.id));
  const plans = new Map<string, GoalPlan>();
  for (const p of output.goals) if (owned.has(p.goalId) && !plans.has(p.goalId)) plans.set(p.goalId, cleanPlan(p));

  // Plans: supersede earlier ones, store the new ones and their milestones.
  const planned = [...plans.values()];
  await db.$transaction([
    db.aiRecommendation.updateMany({
      where: { userId, goalId: { in: planned.map((p) => p.goalId) }, feature: "GOAL_DECOMPOSITION", status: "PENDING" },
      data: { status: "SUPERSEDED" },
    }),
    db.aiRecommendation.createMany({
      data: planned.map((p) => ({ userId, goalId: p.goalId, feature: "GOAL_DECOMPOSITION" as const, output: p as unknown as Prisma.InputJsonValue, model })),
    }),
    db.milestone.deleteMany({ where: { goalId: { in: planned.map((p) => p.goalId) }, completedAt: null } }),
    db.milestone.createMany({
      data: planned.flatMap((p) =>
        p.milestones.map((m, i) => ({ goalId: p.goalId, title: m.title, dueDate: new Date(Date.UTC(year, m.month - 1, 28)), sortOrder: i })),
      ),
    }),
  ]);

  // Images.
  const seen = new Set<string>();
  const found = await pool(planned, 4, async (p) => [p.goalId, await findGoalImages(p.imageQueries, 1, seen)] as const);
  await saveImages(new Map(found));

  const copy = {
    title: clip(output.board.title, 60) || `My ${year}`,
    mantra: clip(output.board.mantra, 80),
    words: output.board.words.map((w) => clip(w, 30)).filter(Boolean).slice(0, 6),
  };
  await rebuildBoard(userId, year, copy);
}

/** Finds fresh images for every goal (or one goal) using the queries from its latest plan. No AI call. */
export async function refreshImages(userId: string, year: number, goalId?: string) {
  const recs = await db.aiRecommendation.findMany({
    where: { userId, feature: "GOAL_DECOMPOSITION", status: "PENDING", goal: { year, ...(goalId ? { id: goalId } : {}) } },
    select: { goalId: true, output: true },
  });
  if (recs.length === 0) throw new VisionError("Create your vision board first", 409);

  const page = 2 + Math.floor(Math.random() * 4);
  const seen = new Set<string>();
  const found = await pool(recs, 4, async (r) => [r.goalId!, await findGoalImages((r.output as GoalPlan).imageQueries ?? [], page, seen)] as const);
  const withImages = found.filter(([, imgs]) => imgs.length > 0);
  if (withImages.length > 0) await saveImages(new Map(withImages));
  await rebuildBoard(userId, year);
}

export async function getGoalPlan(userId: string, goalId: string) {
  const rec = await db.aiRecommendation.findFirst({
    where: { userId, goalId, feature: "GOAL_DECOMPOSITION", status: "PENDING" },
    orderBy: { createdAt: "desc" },
    select: { output: true, createdAt: true },
  });
  return rec ? { plan: rec.output as GoalPlan, createdAt: rec.createdAt } : null;
}

export async function getBoard(userId: string, year: number) {
  return db.visionBoard.findFirst({
    where: { userId, year, isPrimary: true },
    include: { items: { orderBy: { position: "asc" }, include: { goal: { select: { id: true, title: true } } } } },
  });
}

// ── Layout ──────────────────────────────────────────────────────────────────

type BoardCopy = { title: string; mantra: string; words: string[] };
type ItemStyle = { rows: number; cols: number; tone?: string; font?: string };

const TEXT_TONES = ["cream", "blush", "cherry", "cream", "ink", "blush"];
const TEXT_FONTS = ["script", "caps", "serif", "type"];
const IMAGE_SHAPES: { rows: number; cols: number }[] = [
  { rows: 3, cols: 1 },
  { rows: 2, cols: 1 },
  { rows: 2, cols: 2 },
  { rows: 3, cols: 1 },
  { rows: 2, cols: 1 },
  { rows: 2, cols: 1 },
  { rows: 3, cols: 2 },
  { rows: 2, cols: 1 },
];

/**
 * Lays the board out as a dense collage: photos round-robin across life areas with
 * affirmation and word tiles between them, and the mantra near the top. Reuses the
 * board's existing copy unless new copy is given.
 */
export async function rebuildBoard(userId: string, year: number, copy?: BoardCopy) {
  const existing = await db.visionBoard.findFirst({ where: { userId, year, isPrimary: true }, include: { items: true } });
  if (!existing && !copy) return;
  const c: BoardCopy = copy ?? {
    title: existing!.title,
    mantra: existing!.items.find((i) => i.type === "HEADING")?.text ?? "",
    words: existing!.items.filter((i) => i.type === "NOTE").map((i) => i.text ?? ""),
  };

  const goals = await db.goal.findMany({
    where: { userId, year, status: { not: "ARCHIVED" } },
    orderBy: [{ category: { sortOrder: "asc" } }, { createdAt: "asc" }],
    select: { id: true, category: { select: { slug: true } }, images: { orderBy: { createdAt: "asc" }, take: 2 } },
  });
  const plans = new Map(
    (
      await db.aiRecommendation.findMany({
        where: { userId, feature: "GOAL_DECOMPOSITION", status: "PENDING", goalId: { in: goals.map((g) => g.id) } },
        select: { goalId: true, output: true },
      })
    ).map((r) => [r.goalId!, r.output as GoalPlan]),
  );

  // Round-robin images across goals so one area doesn't dominate.
  const images: Prisma.VisionBoardItemCreateManyBoardInput[] = [];
  for (let round = 0; round < 2; round++) {
    for (const g of goals) {
      const img = g.images[round];
      if (img) {
        images.push({ type: "IMAGE", goalId: g.id, imageUrl: img.url, imageSource: img.source, attribution: img.attribution, text: img.alt, categorySlug: g.category.slug });
      }
    }
  }
  const texts: Prisma.VisionBoardItemCreateManyBoardInput[] = [
    ...goals.flatMap((g) => {
      const a = plans.get(g.id)?.affirmation;
      return a ? [{ type: "QUOTE" as const, goalId: g.id, text: a, categorySlug: g.category.slug }] : [];
    }),
    ...c.words.map((w) => ({ type: "NOTE" as const, text: w })),
  ];

  const items: Prisma.VisionBoardItemCreateManyBoardInput[] = [];
  let ti = 0;
  images.forEach((img, i) => {
    items.push({ ...img, style: IMAGE_SHAPES[i % IMAGE_SHAPES.length] satisfies ItemStyle });
    if (i % 2 === 1 && ti < texts.length) {
      const t = texts[ti];
      items.push({ ...t, style: { rows: 1, cols: t.type === "QUOTE" ? 2 : 1, tone: TEXT_TONES[ti % TEXT_TONES.length], font: TEXT_FONTS[ti % TEXT_FONTS.length] } satisfies ItemStyle });
      ti++;
    }
  });
  for (; ti < texts.length; ti++) {
    items.push({ ...texts[ti], style: { rows: 1, cols: texts[ti].type === "QUOTE" ? 2 : 1, tone: TEXT_TONES[ti % TEXT_TONES.length], font: TEXT_FONTS[ti % TEXT_FONTS.length] } });
  }
  if (c.mantra) {
    items.splice(Math.min(3, items.length), 0, { type: "HEADING", text: c.mantra, style: { rows: 2, cols: 2, tone: "cream", font: "caps" } });
  }

  await db.$transaction(async (tx) => {
    const board = existing
      ? await tx.visionBoard.update({ where: { id: existing.id }, data: { title: c.title } })
      : await tx.visionBoard.create({ data: { userId, year, title: c.title, isPrimary: true } });
    await tx.visionBoardItem.deleteMany({ where: { boardId: board.id } });
    await tx.visionBoardItem.createMany({ data: items.map((it, position) => ({ ...it, boardId: board.id, position })) });
  });
}
