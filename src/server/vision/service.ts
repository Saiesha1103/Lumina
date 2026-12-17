import "server-only";
import { db } from "@/server/db";
import { fileUrl, keyFromFileUrl, MAX_IMAGE_BYTES, newImageKey, sniffImage, storage } from "@/server/storage";
import type { GoalInput } from "@/lib/validation/vision";

/**
 * Vision board data layer. Every function takes the session user's id and scopes every
 * query by it — a goal id from the client is never trusted on its own.
 */

export class VisionError extends Error {
  constructor(
    message: string,
    public status: 400 | 404 | 409 | 413 | 415 = 400,
  ) {
    super(message);
  }
}

const MAX_IMAGES_PER_GOAL = 12;

/** Categories the user can see: the 7 system ones plus their own custom ones. */
const visibleCategory = (userId: string) => ({ OR: [{ userId: null }, { userId }] });

export async function listCategoriesWithGoals(userId: string, year: number) {
  return db.visionCategory.findMany({
    where: visibleCategory(userId),
    orderBy: [{ userId: { sort: "asc", nulls: "first" } }, { sortOrder: "asc" }, { name: "asc" }],
    include: {
      goals: {
        where: { userId, year, status: { not: "ARCHIVED" } },
        orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
        select: {
          id: true,
          title: true,
          priority: true,
          status: true,
          targetDate: true,
          images: { take: 1, orderBy: { createdAt: "asc" }, select: { url: true, alt: true } },
        },
      },
    },
  });
}

export async function getCategory(userId: string, slug: string) {
  const category = await db.visionCategory.findFirst({
    where: { slug, ...visibleCategory(userId) },
    // A user's custom category wins over a system one with the same slug.
    orderBy: { userId: { sort: "desc", nulls: "last" } },
  });
  if (!category) throw new VisionError("Category not found", 404);
  return category;
}

export async function listGoalsInCategory(userId: string, categoryId: string, year: number) {
  return db.goal.findMany({
    where: { userId, categoryId, year },
    orderBy: [{ status: "asc" }, { priority: "desc" }, { createdAt: "asc" }],
    include: { images: { take: 3, orderBy: { createdAt: "asc" } } },
  });
}

export async function getGoal(userId: string, goalId: string) {
  const goal = await db.goal.findFirst({
    where: { id: goalId, userId },
    include: { category: true, images: { orderBy: { createdAt: "asc" } } },
  });
  if (!goal) throw new VisionError("Goal not found", 404);
  return goal;
}

function goalData(input: GoalInput) {
  return {
    title: input.title,
    description: input.description ?? null,
    targetDate: input.targetDate ?? null,
    priority: input.priority,
    currentSituation: input.currentSituation ?? null,
    desiredOutcome: input.desiredOutcome ?? null,
    motivation: input.motivation ?? null,
    guidedAnswers: Object.fromEntries(Object.entries(input.guidedAnswers).filter(([, v]) => v.trim() !== "")),
    references: input.references,
  };
}

export async function createGoal(userId: string, year: number, categoryId: string, input: GoalInput) {
  const category = await db.visionCategory.findFirst({ where: { id: categoryId, ...visibleCategory(userId) } });
  if (!category) throw new VisionError("Category not found", 404);
  const goal = await db.goal.create({
    data: { userId, year, categoryId, status: "ACTIVE", ...goalData(input) },
    select: { id: true },
  });
  return goal;
}

/** Simple entry: creates a goal from its title alone. */
export async function addGoal(userId: string, year: number, categoryId: string, title: string) {
  const count = await db.goal.count({ where: { userId, year } });
  if (count >= 60) throw new VisionError("You can have up to 60 goals in a year", 409);
  return createGoal(userId, year, categoryId, {
    title,
    description: null,
    targetDate: null,
    priority: "MEDIUM",
    currentSituation: null,
    desiredOutcome: null,
    motivation: null,
    guidedAnswers: {},
    references: [],
  });
}

export async function renameGoal(userId: string, goalId: string, title: string) {
  const { count } = await db.goal.updateMany({ where: { id: goalId, userId }, data: { title } });
  if (count === 0) throw new VisionError("Goal not found", 404);
}

export async function updateGoal(userId: string, goalId: string, input: GoalInput) {
  const { count } = await db.goal.updateMany({ where: { id: goalId, userId }, data: goalData(input) });
  if (count === 0) throw new VisionError("Goal not found", 404);
}

export async function setGoalStatus(userId: string, goalId: string, status: "ACTIVE" | "ACHIEVED" | "PAUSED" | "ARCHIVED") {
  const { count } = await db.goal.updateMany({ where: { id: goalId, userId }, data: { status } });
  if (count === 0) throw new VisionError("Goal not found", 404);
}

/** Deletes the goal, its images (rows and stored files) and everything that cascades from it. */
export async function deleteGoal(userId: string, goalId: string) {
  const goal = await db.goal.findFirst({ where: { id: goalId, userId }, include: { images: true } });
  if (!goal) throw new VisionError("Goal not found", 404);
  await db.goal.delete({ where: { id: goal.id } });
  await Promise.all(goal.images.map((img) => removeStoredFile(userId, img.url)));
  return { categoryId: goal.categoryId };
}

// ── Images ───────────────────────────────────────────────────────────────────

async function assertCanAddImage(userId: string, goalId: string) {
  const goal = await db.goal.findFirst({
    where: { id: goalId, userId },
    select: { id: true, _count: { select: { images: true } } },
  });
  if (!goal) throw new VisionError("Goal not found", 404);
  if (goal._count.images >= MAX_IMAGES_PER_GOAL) {
    throw new VisionError(`A goal can have up to ${MAX_IMAGES_PER_GOAL} images`, 409);
  }
}

export async function addUploadedImage(userId: string, goalId: string, data: Buffer, alt?: string) {
  await assertCanAddImage(userId, goalId);
  if (data.length === 0) throw new VisionError("The file is empty");
  if (data.length > MAX_IMAGE_BYTES) throw new VisionError("Images must be 5 MB or smaller", 413);
  const type = sniffImage(data);
  if (!type) throw new VisionError("Use a JPG, PNG, WebP or GIF image", 415);

  const key = newImageKey(userId, type.ext);
  await storage().put(key, data, type.mime);
  try {
    const [, image] = await db.$transaction([
      db.upload.create({ data: { userId, key, url: fileUrl(key), mimeType: type.mime, sizeBytes: data.length } }),
      db.goalImage.create({ data: { goalId, url: fileUrl(key), source: "UPLOAD", alt: alt || null } }),
    ]);
    return image;
  } catch (e) {
    await storage().delete(key); // don't leave orphaned files
    throw e;
  }
}

export async function addImageFromUrl(userId: string, goalId: string, url: string, alt?: string) {
  await assertCanAddImage(userId, goalId);
  return db.goalImage.create({ data: { goalId, url, source: "URL", alt: alt || null } });
}

export async function removeGoalImage(userId: string, imageId: string) {
  const image = await db.goalImage.findFirst({ where: { id: imageId, goal: { userId } } });
  if (!image) throw new VisionError("Image not found", 404);
  await db.goalImage.delete({ where: { id: image.id } });
  await removeStoredFile(userId, image.url);
  return { goalId: image.goalId };
}

async function removeStoredFile(userId: string, url: string) {
  const key = keyFromFileUrl(url);
  if (!key || !key.startsWith(`${userId}/`)) return;
  await db.upload.deleteMany({ where: { key, userId } });
  await storage().delete(key);
}

// ── Custom categories ────────────────────────────────────────────────────────

function slugify(name: string) {
  return (
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_]+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 48) || "category"
  );
}

const CUSTOM_ACCENTS = ["#9D4E57", "#70343E", "#C78E88", "#38252B"];

export async function createCustomCategory(userId: string, input: { name: string; description: string }) {
  const base = `my-${slugify(input.name)}`;
  let slug = base;
  for (let i = 2; await db.visionCategory.findFirst({ where: { slug, ...visibleCategory(userId) } }); i++) {
    slug = `${base}-${i}`;
  }
  const count = await db.visionCategory.count({ where: { userId } });
  if (count >= 20) throw new VisionError("You can create up to 20 custom categories", 409);
  const system = await db.visionCategory.findFirst({ where: { userId: null }, select: { questions: true } });
  return db.visionCategory.create({
    data: {
      userId,
      slug,
      name: input.name,
      description: input.description || "Your own area of focus.",
      icon: "sparkles",
      accent: CUSTOM_ACCENTS[count % CUSTOM_ACCENTS.length],
      sortOrder: 100 + count,
      focusAreas: [],
      questions: system?.questions ?? [],
    },
  });
}

/** Deletes one of the user's own categories together with its goals. System categories cannot be deleted. */
export async function deleteCustomCategory(userId: string, categoryId: string) {
  const category = await db.visionCategory.findFirst({
    where: { id: categoryId, userId },
    include: { goals: { where: { userId }, select: { id: true } } },
  });
  if (!category) throw new VisionError("Category not found", 404);
  for (const g of category.goals) await deleteGoal(userId, g.id);
  await db.visionCategory.delete({ where: { id: category.id } });
}

// ── Onboarding ───────────────────────────────────────────────────────────────

/** Moves onboarding from VISION to PROFILE once at least one goal exists. */
export async function completeVisionStep(userId: string, year: number) {
  const goals = await db.goal.count({ where: { userId, year } });
  if (goals === 0) throw new VisionError("Add at least one goal before continuing");
  await db.user.updateMany({ where: { id: userId, onboardingStep: "VISION" }, data: { onboardingStep: "PROFILE" } });
}
