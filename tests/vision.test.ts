import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import { db } from "@/server/db";
import * as vision from "@/server/vision/service";
import * as auth from "@/server/auth/service";
import { goalSchema } from "@/lib/validation/vision";
import { keyFromFileUrl, sniffImage } from "@/server/storage";
import { VISION_CATEGORIES } from "../prisma/seed-data";

const PASSWORD = "correct-horse-9";
// Smallest valid PNG (1×1 transparent pixel).
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

let categoryId: string;

const goal = (over: Partial<Record<string, unknown>> = {}) =>
  goalSchema.parse({ title: "Learn guitar", priority: "HIGH", ...over });

async function user(email: string) {
  return (await auth.registerUser({ name: email.split("@")[0], email, password: PASSWORD })).id;
}

beforeAll(async () => {
  // Make sure the system categories exist in the test database.
  for (const c of VISION_CATEGORIES) {
    const existing = await db.visionCategory.findFirst({ where: { userId: null, slug: c.slug } });
    if (!existing) await db.visionCategory.create({ data: c });
  }
  categoryId = (await db.visionCategory.findFirstOrThrow({ where: { userId: null, slug: "skills-creativity" } })).id;
});

beforeEach(async () => {
  await db.user.deleteMany();
});

afterAll(async () => {
  await db.user.deleteMany();
  await db.$disconnect();
});

describe("goal validation", () => {
  it("normalises empty strings, parses dates and rejects bad links", () => {
    const g = goal({ description: "  ", targetDate: "2027-06-30", references: ["https://example.com/course"] });
    expect(g.description).toBeNull();
    expect(g.targetDate?.toISOString()).toBe("2027-06-30T00:00:00.000Z");
    expect(goalSchema.safeParse({ title: "" }).success).toBe(false);
    expect(goalSchema.safeParse({ title: "x", targetDate: "30/06/2027" }).success).toBe(false);
    expect(goalSchema.safeParse({ title: "x", references: ["javascript:alert(1)"] }).success).toBe(false);
  });
});

describe("goal CRUD", () => {
  it("creates, reads, updates, changes status and deletes a goal", async () => {
    const a = await user("a@example.com");
    const { id } = await vision.createGoal(a, 2027, categoryId, goal({ guidedAnswers: { "How will you measure success?": "Play 3 songs", empty: "  " } }));

    let g = await vision.getGoal(a, id);
    expect(g.title).toBe("Learn guitar");
    expect(g.priority).toBe("HIGH");
    expect(g.guidedAnswers).toEqual({ "How will you measure success?": "Play 3 songs" }); // blanks dropped

    await vision.updateGoal(a, id, goal({ title: "Learn guitar properly", priority: "MEDIUM" }));
    await vision.setGoalStatus(a, id, "ACHIEVED");
    g = await vision.getGoal(a, id);
    expect([g.title, g.priority, g.status]).toEqual(["Learn guitar properly", "MEDIUM", "ACHIEVED"]);

    const cats = await vision.listCategoriesWithGoals(a, 2027);
    expect(cats.find((c) => c.id === categoryId)?.goals).toHaveLength(1);
    expect(cats.filter((c) => c.userId === null)).toHaveLength(7);

    await vision.deleteGoal(a, id);
    await expect(vision.getGoal(a, id)).rejects.toThrow("Goal not found");
  });

  it("isolates goals between users", async () => {
    const a = await user("a@example.com");
    const b = await user("b@example.com");
    const { id } = await vision.createGoal(a, 2027, categoryId, goal());

    await expect(vision.getGoal(b, id)).rejects.toThrow("Goal not found");
    await expect(vision.updateGoal(b, id, goal({ title: "hacked" }))).rejects.toThrow("Goal not found");
    await expect(vision.setGoalStatus(b, id, "ARCHIVED")).rejects.toThrow("Goal not found");
    await expect(vision.deleteGoal(b, id)).rejects.toThrow("Goal not found");
    await expect(vision.addImageFromUrl(b, id, "https://example.com/x.jpg")).rejects.toThrow("Goal not found");
    expect((await vision.getGoal(a, id)).title).toBe("Learn guitar");
    expect(await vision.listGoalsInCategory(b, categoryId, 2027)).toHaveLength(0);
  });
});

describe("custom categories", () => {
  it("are private to their owner and delete together with their goals", async () => {
    const a = await user("a@example.com");
    const b = await user("b@example.com");
    const cat = await vision.createCustomCategory(a, { name: "Travel & Adventure", description: "" });
    expect(cat.slug).toBe("my-travel-adventure");
    expect(cat.questions.length).toBe(7);

    await expect(vision.getCategory(b, cat.slug)).rejects.toThrow("Category not found");
    await expect(vision.createGoal(b, 2027, cat.id, goal())).rejects.toThrow("Category not found");
    await expect(vision.deleteCustomCategory(b, cat.id)).rejects.toThrow("Category not found");

    const second = await vision.createCustomCategory(a, { name: "Travel & Adventure", description: "" });
    expect(second.slug).toBe("my-travel-adventure-2");

    await vision.createGoal(a, 2027, cat.id, goal({ title: "Visit Japan" }));
    await vision.deleteCustomCategory(a, cat.id);
    expect(await db.goal.count({ where: { userId: a } })).toBe(0);
    // System categories can never be deleted through this path.
    await expect(vision.deleteCustomCategory(a, categoryId)).rejects.toThrow("Category not found");
  });
});

describe("goal images", () => {
  it("detects real image types from bytes, not the extension", () => {
    expect(sniffImage(PNG)?.mime).toBe("image/png");
    expect(sniffImage(Buffer.from("<svg onload=alert(1)></svg> padding"))).toBeNull();
  });

  it("stores uploads under the user's prefix, rejects non-images and cleans up files", async () => {
    const a = await user("a@example.com");
    const { id } = await vision.createGoal(a, 2027, categoryId, goal());

    await expect(vision.addUploadedImage(a, id, Buffer.from("not an image at all"))).rejects.toThrow(/JPG, PNG/);

    const img = await vision.addUploadedImage(a, id, PNG, "guitar");
    const key = keyFromFileUrl(img.url)!;
    expect(key.startsWith(`${a}/`)).toBe(true);
    const file = path.join(process.cwd(), ".uploads", key);
    expect(existsSync(file)).toBe(true);
    expect(await db.upload.count({ where: { userId: a } })).toBe(1);

    await vision.removeGoalImage(a, img.id);
    expect(existsSync(file)).toBe(false);
    expect(await db.upload.count({ where: { userId: a } })).toBe(0);

    // Account deletion removes remaining files too.
    const img2 = await vision.addUploadedImage(a, id, PNG);
    const file2 = path.join(process.cwd(), ".uploads", keyFromFileUrl(img2.url)!);
    await auth.deleteAccount(a, PASSWORD);
    expect(existsSync(file2)).toBe(false);
  });

  it("caps images per goal", async () => {
    const a = await user("a@example.com");
    const { id } = await vision.createGoal(a, 2027, categoryId, goal());
    for (let i = 0; i < 12; i++) await vision.addImageFromUrl(a, id, `https://example.com/${i}.jpg`);
    await expect(vision.addImageFromUrl(a, id, "https://example.com/13.jpg")).rejects.toThrow(/up to 12/);
  });
});

describe("onboarding", () => {
  it("advances from VISION to PROFILE only once a goal exists", async () => {
    const a = await user("a@example.com");
    await expect(vision.completeVisionStep(a, 2027)).rejects.toThrow(/at least one goal/);
    await vision.createGoal(a, 2027, categoryId, goal());
    await db.user.update({ where: { id: a }, data: { planYear: 2027 } });
    await vision.completeVisionStep(a, 2027);
    expect((await db.user.findUniqueOrThrow({ where: { id: a } })).onboardingStep).toBe("PROFILE");
  });
});
