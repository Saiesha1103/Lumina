import "server-only";
import { db } from "@/server/db";

/**
 * Fixed-window rate limiter stored in Postgres (works across serverless instances).
 * Returns true when the action is allowed.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowSeconds * 1000);

  const bucket = await db.rateLimit.findUnique({ where: { key } });
  if (!bucket || bucket.resetAt <= now) {
    await db.rateLimit.upsert({
      where: { key },
      create: { key, count: 1, resetAt },
      update: { count: 1, resetAt },
    });
    return true;
  }
  if (bucket.count >= limit) return false;
  await db.rateLimit.update({ where: { key }, data: { count: { increment: 1 } } });
  return true;
}
