import "server-only";
import { z } from "zod";

/**
 * Validated server environment. Optional integrations (AI, images, email, storage)
 * degrade gracefully: features report "not configured" instead of crashing.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  APP_URL: z.string().url().default("http://localhost:3000"),

  // AI: Gemini (free tier) or Claude. With AI_PROVIDER unset, whichever has credentials is used.
  AI_PROVIDER: z.enum(["gemini", "anthropic"]).optional(),
  AI_MODEL: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),

  // Images (Phase 4)
  UNSPLASH_ACCESS_KEY: z.string().optional(),
  PEXELS_API_KEY: z.string().optional(),

  // Storage: "local" (dev) or "s3" (R2/S3 in production)
  STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
  S3_ENDPOINT: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_PUBLIC_URL: z.string().optional(),

  // Food data (Phase 5)
  USDA_API_KEY: z.string().optional(),

  // Email: "console" (dev) or "resend"
  MAIL_DRIVER: z.enum(["console", "resend"]).default("console"),
  RESEND_API_KEY: z.string().optional(),
  MAIL_FROM: z.string().default("Lumina <no-reply@lumina.local>"),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("❌ Invalid environment:", z.flattenError(parsed.error).fieldErrors);
  throw new Error("Invalid environment variables — see .env.example");
}

export const env = parsed.data;
