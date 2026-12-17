import "server-only";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { ApiError as GeminiApiError, GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { env } from "@/server/env";

/**
 * Model providers behind the AI gateway. Each takes the same request (system prompt, user
 * prompt, output schema) and returns schema-validated output, so features never depend on
 * which provider is configured. Switch with AI_PROVIDER / AI_MODEL in the environment.
 */

export type ProviderName = "gemini" | "anthropic";

export class ProviderError extends Error {
  constructor(
    message: string,
    public code: "not_configured" | "rate_limited" | "refused" | "failed" = "failed",
  ) {
    super(message);
  }
}

export type ProviderRequest<T extends z.ZodType> = {
  system: string;
  prompt: string;
  schema: T;
  effort: "low" | "medium" | "high";
  maxTokens: number;
};

export type ProviderResult<T> = { output: T; model: string; inputTokens?: number; outputTokens?: number };

const DEFAULT_MODEL: Record<ProviderName, string> = {
  gemini: "gemini-3.5-flash",
  anthropic: "claude-opus-5-5",
};

function anthropicCredentials() {
  return Boolean(
    env.ANTHROPIC_API_KEY ||
      process.env.ANTHROPIC_AUTH_TOKEN ||
      process.env.ANTHROPIC_PROFILE ||
      existsSync(path.join(os.homedir(), ".config", "anthropic")),
  );
}

/** The provider to use, or null when no credentials are configured. */
export function activeProvider(): ProviderName | null {
  if (env.AI_PROVIDER === "gemini") return env.GEMINI_API_KEY ? "gemini" : null;
  if (env.AI_PROVIDER === "anthropic") return anthropicCredentials() ? "anthropic" : null;
  if (env.GEMINI_API_KEY) return "gemini";
  if (anthropicCredentials()) return "anthropic";
  return null;
}

function modelFor(provider: ProviderName) {
  return env.AI_MODEL || DEFAULT_MODEL[provider];
}

// ── Gemini ───────────────────────────────────────────────────────────────────

let gemini: GoogleGenAI | null = null;

/** JSON Schema for Gemini's structured output (it ignores/doesn't need `$schema`). */
export function jsonSchema(schema: z.ZodType) {
  const json = z.toJSONSchema(schema) as Record<string, unknown>;
  delete json.$schema;
  return json;
}

/**
 * Flash models to try in order when AI_MODEL isn't set. Google renames and retires models
 * often, and free-tier access differs per model, so a missing model (404) or one with no free
 * quota is skipped and the first that works is remembered for later calls.
 */
// Checked against a free key on 2026-12-17 (2.5 models are retired for new keys).
const GEMINI_CANDIDATES = ["gemini-3.5-flash", "gemini-3.8-flash", "gemini-3.5-flash-lite"];
let workingGeminiModel: string | null = null;
const GEMINI_TIMEOUT_MS = 120_000;

function unavailableModel(e: InstanceType<typeof GeminiApiError>) {
  // 404: model doesn't exist for this key. 429 with a zero limit: not on this key's free tier.
  return e.status === 404 || (e.status === 429 && /limit:\s*0\b/i.test(e.message));
}

async function callGemini<T extends z.ZodType>(req: ProviderRequest<T>): Promise<ProviderResult<z.infer<T>>> {
  gemini ??= new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  const candidates = env.AI_MODEL ? [env.AI_MODEL] : workingGeminiModel ? [workingGeminiModel, ...GEMINI_CANDIDATES.filter((m) => m !== workingGeminiModel)] : GEMINI_CANDIDATES;

  let response;
  let model = candidates[0];
  for (let i = 0; i < candidates.length; i++) {
    model = candidates[i];
    try {
      response = await gemini.models.generateContent({
        model,
        contents: req.prompt,
        config: {
          systemInstruction: req.system,
          responseMimeType: "application/json",
          responseJsonSchema: jsonSchema(req.schema),
          maxOutputTokens: req.maxTokens,
          temperature: 0.7,
          httpOptions: { timeout: GEMINI_TIMEOUT_MS },
        },
      });
      workingGeminiModel = model;
      break;
    } catch (e) {
      if (e instanceof GeminiApiError) {
        if (unavailableModel(e) && i < candidates.length - 1) {
          console.warn(`[ai] Gemini model ${model} unavailable (${e.status}); trying ${candidates[i + 1]}`);
          continue;
        }
        if (e.status === 429) {
          throw new ProviderError("The free AI quota is used up for now. Please try again in a few minutes.", "rate_limited");
        }
        if ((e.status === 400 && /api key/i.test(e.message)) || e.status === 401 || e.status === 403) {
          throw new ProviderError("The Gemini API key was rejected. Check GEMINI_API_KEY on the server.", "not_configured");
        }
        console.error("[ai] Gemini error", model, e.status, e.message);
        throw new ProviderError("The AI service had a problem. Please try again.");
      }
      if (e instanceof Error && /abort|timeout/i.test(`${e.name} ${e.message}`)) {
        throw new ProviderError("The AI took too long to answer. Please try again.");
      }
      throw e;
    }
  }
  if (!response) throw new ProviderError("The AI service had a problem. Please try again.");

  const finish = response.candidates?.[0]?.finishReason;
  if (response.promptFeedback?.blockReason || finish === "SAFETY" || finish === "PROHIBITED_CONTENT" || finish === "BLOCKLIST") {
    throw new ProviderError("The AI couldn’t help with this request. Try rephrasing your goals.", "refused");
  }
  if (finish === "MAX_TOKENS") {
    throw new ProviderError("The AI response was incomplete. Please try again with fewer goals at once.");
  }
  const parsed = parseJson(response.text, req.schema);
  return {
    output: parsed,
    model: response.modelVersion ?? model,
    inputTokens: response.usageMetadata?.promptTokenCount,
    outputTokens: (response.usageMetadata?.candidatesTokenCount ?? 0) + (response.usageMetadata?.thoughtsTokenCount ?? 0) || undefined,
  };
}

function parseJson<T extends z.ZodType>(text: string | undefined, schema: T): z.infer<T> {
  try {
    const result = schema.safeParse(JSON.parse(text ?? ""));
    if (result.success) return result.data;
    console.error("[ai] output did not match schema", z.flattenError(result.error));
  } catch {
    console.error("[ai] output was not valid JSON");
  }
  throw new ProviderError("The AI returned something unexpected. Please try again.");
}

// ── Claude ───────────────────────────────────────────────────────────────────

let anthropic: Anthropic | null = null;

async function callAnthropic<T extends z.ZodType>(req: ProviderRequest<T>): Promise<ProviderResult<z.infer<T>>> {
  anthropic ??= new Anthropic(); // resolves ANTHROPIC_API_KEY / `ant auth login` from the environment
  let response;
  try {
    response = await anthropic.beta.messages.parse({
      model: modelFor("anthropic"),
      max_tokens: req.maxTokens,
      thinking: { type: "adaptive" },
      output_config: { effort: req.effort, format: betaZodOutputFormat(req.schema) },
      // If the main model declines for policy reasons, the API retries on its default fallback.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: req.system,
      messages: [{ role: "user", content: req.prompt }],
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) {
      throw new ProviderError("AI credentials were rejected. Check the server’s Claude sign-in or API key.", "not_configured");
    }
    if (e instanceof Anthropic.RateLimitError) {
      throw new ProviderError("The AI service is busy right now. Please try again in a minute.", "rate_limited");
    }
    if (e instanceof Anthropic.APIError) {
      console.error("[ai] Claude error", e.status, e.message);
      throw new ProviderError("The AI service had a problem. Please try again.");
    }
    throw e;
  }
  if (response.stop_reason === "refusal") {
    throw new ProviderError("The AI couldn’t help with this request. Try rephrasing your goals.", "refused");
  }
  if (response.stop_reason === "max_tokens" || !response.parsed_output) {
    throw new ProviderError("The AI response was incomplete. Please try again with fewer goals at once.");
  }
  return {
    output: response.parsed_output as z.infer<T>,
    model: response.model,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
  };
}

export function callProvider<T extends z.ZodType>(provider: ProviderName, req: ProviderRequest<T>) {
  return provider === "gemini" ? callGemini(req) : callAnthropic(req);
}
