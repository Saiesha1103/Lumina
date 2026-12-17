import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import * as auth from "@/server/auth/service";
import * as vision from "@/server/vision/service";
import { setImageFetchForTests } from "@/server/images";
import { VISION_CATEGORIES } from "../prisma/seed-data";

// The AI call is simulated; everything else (DB, layout, ownership checks) is real.
const ai = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock("@/server/ai/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/ai/client")>()),
  generateStructured: ai.generate,
}));
const board = await import("@/server/vision/board");

let categoryId: string;
let imageCalls: string[] = [];

function fakeOpenverse(failFor?: RegExp) {
  setImageFetchForTests(async (input) => {
    const url = new URL(String(input));
    imageCalls.push(url.toString());
    const q = url.searchParams.get("q") ?? "";
    if (failFor?.test(q)) return new Response("down", { status: 503 });
    const page = url.searchParams.get("page");
    const results = [1, 2, 3].map((n) => ({
      url: `https://img.example/${encodeURIComponent(q)}/${page}/${n}.jpg`,
      title: `${q} ${n}`,
      creator: "Someone",
      license: "by",
      width: 800,
      height: 1200,
    }));
    return Response.json({ results });
  });
}

function planFor(goalIds: string[], extra: { goalId: string }[] = []) {
  return {
    model: "claude-opus-5-5",
    recommendationId: "rec",
    output: {
      board: { title: "My 2027", mantra: "I am creating the life I want", words: ["consistency", "calm mornings"] },
      goals: [...goalIds.map((id) => ({ goalId: id })), ...extra].map(({ goalId }) => ({
        goalId,
        summary: "Build it slowly with a weekly rhythm.",
        firstSteps: ["Step one", "Step two", "Step three", "Step four", "Step five"],
        milestones: [
          { title: "First month done", month: 2 },
          { title: "Halfway", month: 6.4 },
          { title: "Out of range month", month: 15 },
        ],
        weeklyHabit: "Practise 20 minutes, 5 days a week",
        affirmation: "I show up for myself",
        imageQueries: ["morning yoga sunlight", "fresh fruit bowl"],
        caution: null,
      })),
    },
  };
}

async function user(email: string) {
  return (await auth.registerUser({ name: "Test", email, password: "correct-horse-9" })).id;
}

beforeAll(async () => {
  for (const c of VISION_CATEGORIES) {
    if (!(await db.visionCategory.findFirst({ where: { userId: null, slug: c.slug } }))) await db.visionCategory.create({ data: c });
  }
  categoryId = (await db.visionCategory.findFirstOrThrow({ where: { userId: null, slug: "health-fitness" } })).id;
});

beforeEach(async () => {
  await db.user.deleteMany();
  ai.generate.mockReset();
  imageCalls = [];
  fakeOpenverse();
});

afterAll(async () => {
  setImageFetchForTests(null);
  await db.user.deleteMany();
  await db.$disconnect();
});

describe("vision board generation", () => {
  it("stores a plan, milestones and pictures per goal and lays out a collage", async () => {
    const a = await user("a@example.com");
    const g1 = await vision.addGoal(a, 2027, categoryId, "Get fitter");
    const g2 = await vision.addGoal(a, 2027, categoryId, "Sleep 8 hours");
    ai.generate.mockResolvedValue(planFor([g1.id, g2.id]));

    await board.generateVisionBoard(a, 2027);

    // The prompt contains the user's goals and nothing else from the account.
    const call = ai.generate.mock.calls[0][0];
    expect(call.userId).toBe(a);
    expect(call.prompt).toContain("Get fitter");
    expect(call.system).toMatch(/crash diets/);

    const plan = await board.getGoalPlan(a, g1.id);
    expect(plan?.plan.firstSteps).toHaveLength(4); // clipped
    const milestones = await db.milestone.findMany({ where: { goalId: g1.id }, orderBy: { sortOrder: "asc" } });
    expect(milestones.map((m) => m.dueDate?.getUTCMonth())).toEqual([1, 5, 11]); // months clamped to 1–12

    const images = await db.goalImage.findMany({ where: { goalId: g1.id } });
    expect(images).toHaveLength(2);
    expect(images.every((i) => i.source === "OPENVERSE" && i.attribution?.includes("Openverse"))).toBe(true);

    const b = await board.getBoard(a, 2027);
    const types = b!.items.map((i) => i.type);
    expect(b!.title).toBe("My 2027");
    expect(types.filter((t) => t === "IMAGE")).toHaveLength(4);
    expect(types).toContain("HEADING");
    expect(types.filter((t) => t === "QUOTE")).toHaveLength(2);
    expect(types.filter((t) => t === "NOTE")).toHaveLength(2);
    // No duplicate pictures across goals.
    const urls = b!.items.map((i) => i.imageUrl).filter(Boolean);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("ignores AI output for goals the user doesn't own", async () => {
    const a = await user("a@example.com");
    const b = await user("b@example.com");
    const mine = await vision.addGoal(a, 2027, categoryId, "Run 5k");
    const theirs = await vision.addGoal(b, 2027, categoryId, "Private goal");
    ai.generate.mockResolvedValue(planFor([mine.id], [{ goalId: theirs.id }]));

    await board.generateVisionBoard(a, 2027);

    expect(await db.aiRecommendation.count({ where: { goalId: theirs.id } })).toBe(0);
    expect(await db.goalImage.count({ where: { goalId: theirs.id } })).toBe(0);
    expect(await db.milestone.count({ where: { goalId: theirs.id } })).toBe(0);
    expect(await board.getBoard(b, 2027)).toBeNull();
    await expect(board.refreshImages(b, 2027, mine.id)).rejects.toThrow(/Create your vision board/);
  });

  it("needs at least one goal and never calls the AI without one", async () => {
    const a = await user("a@example.com");
    await expect(board.generateVisionBoard(a, 2027)).rejects.toThrow(/Add at least one goal/);
    expect(ai.generate).not.toHaveBeenCalled();
  });

  it("regenerating supersedes old plans and keeps the user's own uploads", async () => {
    const a = await user("a@example.com");
    const g = await vision.addGoal(a, 2027, categoryId, "Cook at home");
    const own = await vision.addImageFromUrl(a, g.id, "https://example.com/mine.jpg");
    await db.goalImage.update({ where: { id: own.id }, data: { source: "UPLOAD" } });
    ai.generate.mockResolvedValue(planFor([g.id]));

    await board.generateVisionBoard(a, 2027);
    await board.generateVisionBoard(a, 2027);

    expect(await db.aiRecommendation.count({ where: { goalId: g.id, status: "PENDING" } })).toBe(1);
    expect(await db.aiRecommendation.count({ where: { goalId: g.id, status: "SUPERSEDED" } })).toBe(1);
    expect(await db.goalImage.count({ where: { goalId: g.id, source: "UPLOAD" } })).toBe(1);
    expect(await db.goalImage.count({ where: { goalId: g.id, source: "OPENVERSE" } })).toBe(2);
    expect(await db.milestone.count({ where: { goalId: g.id } })).toBe(3);
  });

  it("finds new pictures without calling the AI, and survives image API outages", async () => {
    const a = await user("a@example.com");
    const g = await vision.addGoal(a, 2027, categoryId, "Learn guitar");
    ai.generate.mockResolvedValue(planFor([g.id]));
    await board.generateVisionBoard(a, 2027);
    const before = (await db.goalImage.findMany({ where: { goalId: g.id } })).map((i) => i.url).sort();

    await board.refreshImages(a, 2027, g.id);
    const after = (await db.goalImage.findMany({ where: { goalId: g.id } })).map((i) => i.url).sort();
    expect(after).not.toEqual(before);
    expect(ai.generate).toHaveBeenCalledTimes(1);

    // First query fails → second query is used.
    fakeOpenverse(/yoga/);
    await board.refreshImages(a, 2027);
    const urls = (await db.goalImage.findMany({ where: { goalId: g.id } })).map((i) => i.url);
    expect(urls.every((u) => u.includes("fruit"))).toBe(true);

    // Everything down → old pictures stay, board still renders.
    fakeOpenverse(/.*/);
    await board.refreshImages(a, 2027);
    expect(await db.goalImage.count({ where: { goalId: g.id } })).toBe(2);
    expect((await board.getBoard(a, 2027))!.items.length).toBeGreaterThan(0);
  });

  it("rebuilds the board when goals are removed", async () => {
    const a = await user("a@example.com");
    const g1 = await vision.addGoal(a, 2027, categoryId, "Goal one");
    const g2 = await vision.addGoal(a, 2027, categoryId, "Goal two");
    ai.generate.mockResolvedValue(planFor([g1.id, g2.id]));
    await board.generateVisionBoard(a, 2027);

    await vision.deleteGoal(a, g2.id);
    await board.rebuildBoard(a, 2027);
    const b = await board.getBoard(a, 2027);
    expect(b!.items.some((i) => i.goal?.id === g2.id)).toBe(false);
    expect(b!.items.find((i) => i.type === "HEADING")?.text).toBe("I am creating the life I want");
  });
});

describe("simple goal entry", () => {
  it("adds and renames goals by title, scoped to the owner", async () => {
    const a = await user("a@example.com");
    const b = await user("b@example.com");
    const g = await vision.addGoal(a, 2027, categoryId, "Drink more water");
    await vision.renameGoal(a, g.id, "Drink 2 litres of water a day");
    expect((await vision.getGoal(a, g.id)).title).toBe("Drink 2 litres of water a day");
    await expect(vision.renameGoal(b, g.id, "hacked")).rejects.toThrow("Goal not found");
  });
});
