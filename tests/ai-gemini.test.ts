import { afterAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";

// Simulated Google client: each test sets what generateContent returns or throws.
const google = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock("@google/genai", async (importOriginal) => {
  const real = await importOriginal<typeof import("@google/genai")>();
  return {
    ...real,
    GoogleGenAI: class {
      models = { generateContent: google.generate };
    },
  };
});

process.env.GEMINI_API_KEY = "test-key";
process.env.AI_PROVIDER = "gemini";
const { ApiError } = await import("@google/genai");
const { activeProvider, callProvider, jsonSchema } = await import("@/server/ai/providers");
const { boardPlanSchema } = await import("@/server/vision/board");

const schema = z.object({ title: z.string(), steps: z.array(z.string()), note: z.string().nullable() });
const req = { system: "sys", prompt: "my goals", schema, effort: "medium" as const, maxTokens: 1000 };
const ok = (text: string, finishReason = "STOP") => ({
  text,
  candidates: [{ finishReason }],
  modelVersion: "gemini-flash-test",
  usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 20, thoughtsTokenCount: 5 },
});

afterAll(() => {
  delete process.env.GEMINI_API_KEY;
  delete process.env.AI_PROVIDER;
});

describe("Gemini provider", () => {
  it("is selected when its key is set", () => {
    expect(activeProvider()).toBe("gemini");
  });

  it("sends a JSON schema and returns validated output with usage", async () => {
    google.generate.mockResolvedValue(ok(JSON.stringify({ title: "Run", steps: ["a"], note: null })));
    const result = await callProvider("gemini", req);
    expect(result).toEqual({ output: { title: "Run", steps: ["a"], note: null }, model: "gemini-flash-test", inputTokens: 10, outputTokens: 25 });

    const call = google.generate.mock.lastCall![0];
    expect(call.model).toBe("gemini-3.5-flash");
    expect(call.config.systemInstruction).toBe("sys");
    expect(call.config.responseMimeType).toBe("application/json");
    expect(call.config.responseJsonSchema.$schema).toBeUndefined();
    expect(call.config.responseJsonSchema.required).toEqual(["title", "steps", "note"]);
  });

  it("skips models that don't exist or aren't free for the key, and remembers the one that works", async () => {
    const seen: string[] = [];
    google.generate.mockImplementation(async ({ model }: { model: string }) => {
      seen.push(model);
      if (model === "gemini-3.5-flash") throw new ApiError({ message: "models/gemini-3.5-flash is not found", status: 404 });
      if (model === "gemini-3.8-flash") throw new ApiError({ message: "Quota exceeded, limit: 0, model: gemini-3.8-flash", status: 429 });
      return ok(JSON.stringify({ title: "x", steps: [], note: null }));
    });
    const first = await callProvider("gemini", req);
    expect(seen).toEqual(["gemini-3.5-flash", "gemini-3.8-flash", "gemini-3.5-flash-lite"]);
    expect(first.output.title).toBe("x");

    seen.length = 0;
    await callProvider("gemini", req);
    expect(seen).toEqual(["gemini-3.5-flash-lite"]); // remembered
  });

  it("produces a plain JSON schema for the real board plan", () => {
    const s = jsonSchema(boardPlanSchema) as { type: string; properties: Record<string, unknown> };
    expect(s.type).toBe("object");
    expect(Object.keys(s.properties)).toEqual(["board", "goals"]);
    expect(JSON.stringify(s)).toContain("imageQueries");
  });

  it("maps blocked content, cut-off output and bad JSON to friendly errors", async () => {
    google.generate.mockResolvedValue({ ...ok(""), promptFeedback: { blockReason: "SAFETY" } });
    await expect(callProvider("gemini", req)).rejects.toHaveProperty("code", "refused");

    google.generate.mockResolvedValue(ok("{}", "SAFETY"));
    await expect(callProvider("gemini", req)).rejects.toHaveProperty("code", "refused");

    google.generate.mockResolvedValue(ok('{"title":"Ru', "MAX_TOKENS"));
    await expect(callProvider("gemini", req)).rejects.toThrow(/incomplete/);

    google.generate.mockResolvedValue(ok("not json"));
    await expect(callProvider("gemini", req)).rejects.toThrow(/unexpected/);

    google.generate.mockResolvedValue(ok(JSON.stringify({ title: 5 })));
    await expect(callProvider("gemini", req)).rejects.toThrow(/unexpected/);
  });

  it.each([
    [429, "Resource exhausted", "rate_limited"],
    [400, "API key not valid. Please pass a valid API key.", "not_configured"],
    [403, "Permission denied", "not_configured"],
    [500, "Internal error", "failed"],
  ])("maps HTTP %i errors", async (status, message, code) => {
    google.generate.mockImplementation(async () => {
      throw new ApiError({ message, status });
    });
    let caught: unknown;
    try {
      await callProvider("gemini", req);
    } catch (e) {
      caught = e;
    }
    expect((caught as { code?: string }).code).toBe(code);
  });
});
