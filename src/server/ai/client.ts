import "server-only";
import type { z } from "zod";
import { db } from "@/server/db";
import { rateLimit } from "@/server/auth/rate-limit";
import type { AiFeature, Prisma } from "@/generated/prisma/client";
import { activeProvider, callProvider, ProviderError } from "./providers";

/**
 * Server-side AI gateway. All model calls go through here: credentials never reach the
 * browser, every output is schema-validated and stored for review, and calls are rate-limited.
 * Use AI only where it adds real value; anything a formula or rule can do well stays rule-based.
 */

export { ProviderError as AiError };

/** True when a provider (Gemini or Claude) has credentials on the server. */
export function aiConfigured() {
  return activeProvider() !== null;
}

type GenerateOptions<T extends z.ZodType> = {
  userId: string;
  feature: AiFeature;
  goalId?: string;
  system: string;
  prompt: string;
  schema: T;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
  /** Stored with the recommendation for auditing (never includes secrets). */
  input?: Prisma.InputJsonValue;
};

const HOURLY_LIMIT = 20;

export async function generateStructured<T extends z.ZodType>(opts: GenerateOptions<T>): Promise<{ output: z.infer<T>; recommendationId: string; model: string }> {
  const provider = activeProvider();
  if (!provider) {
    throw new ProviderError("AI isn’t connected yet. Add an AI key on the server to enable this.", "not_configured");
  }
  if (!(await rateLimit(`ai:${opts.userId}`, HOURLY_LIMIT, 3600))) {
    throw new ProviderError("You’ve made a lot of AI requests in the last hour. Please try again a little later.", "rate_limited");
  }

  const result = await callProvider(provider, {
    system: opts.system,
    prompt: opts.prompt,
    schema: opts.schema,
    effort: opts.effort ?? "medium",
    maxTokens: opts.maxTokens ?? 16000,
  });

  const rec = await db.aiRecommendation.create({
    data: {
      userId: opts.userId,
      goalId: opts.goalId,
      feature: opts.feature,
      input: opts.input,
      output: result.output as Prisma.InputJsonValue,
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
    },
    select: { id: true },
  });
  return { output: result.output as z.infer<T>, recommendationId: rec.id, model: result.model };
}
