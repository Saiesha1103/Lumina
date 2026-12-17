import "server-only";
import { cookies, headers } from "next/headers";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { generateToken, hashToken } from "./crypto";

export const SESSION_COOKIE = "lumina_session";
const SESSION_DAYS = 30;
const RENEW_AFTER_MS = 24 * 60 * 60 * 1000; // extend sliding expiry at most once a day

function expiry() {
  return new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
}

export async function createSession(userId: string) {
  const token = generateToken();
  const expiresAt = expiry();
  const userAgent = (await headers()).get("user-agent")?.slice(0, 255) ?? null;
  await db.session.create({ data: { userId, tokenHash: hashToken(token), expiresAt, userAgent } });

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** Resolve the session cookie to a user, renewing a valid session's expiry. */
export async function validateSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          onboardingStep: true,
          planYear: true,
          timezone: true,
          createdAt: true,
        },
      },
    },
  });
  if (!session) return null;

  if (session.expiresAt <= new Date()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  if (Date.now() - session.lastUsedAt.getTime() > RENEW_AFTER_MS) {
    await db.session.update({
      where: { id: session.id },
      data: { lastUsedAt: new Date(), expiresAt: expiry() },
    });
  }
  return { sessionId: session.id, user: session.user };
}

export async function destroyCurrentSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  store.delete(SESSION_COOKIE);
}

/** Revoke every session for a user except (optionally) the current one. */
export async function revokeSessions(userId: string, exceptSessionId?: string) {
  await db.session.deleteMany({
    where: { userId, ...(exceptSessionId ? { NOT: { id: exceptSessionId } } : {}) },
  });
}
