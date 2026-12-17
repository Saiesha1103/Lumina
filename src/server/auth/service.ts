import "server-only";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { sendMail } from "@/server/mail";
import { storage } from "@/server/storage";
import { generateToken, getDummyHash, hashPassword, hashToken, verifyPassword } from "./crypto";

/**
 * Framework-independent auth logic (no cookies / headers) so it can be unit tested
 * and reused by a future mobile API.
 */

const RESET_TOKEN_MINUTES = 30;

export class AuthError extends Error {
  constructor(
    message: string,
    public field?: string,
  ) {
    super(message);
  }
}

function defaultPlanYear(now = new Date()) {
  // From November onwards people are usually planning next year.
  return now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  timezone?: string;
}) {
  const existing = await db.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) throw new AuthError("An account with this email already exists", "email");

  const user = await db.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      timezone: input.timezone || "UTC",
      planYear: defaultPlanYear(),
      privacy: { create: {} },
    },
    select: { id: true },
  });
  await db.auditLog.create({ data: { userId: user.id, action: "auth.register" } });
  return user;
}

export async function authenticate(email: string, password: string) {
  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true },
  });
  // Always run bcrypt so response time doesn't reveal whether the email exists.
  const ok = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !ok) throw new AuthError("Incorrect email or password");
  await db.auditLog.create({ data: { userId: user.id, action: "auth.login" } });
  return { id: user.id };
}

/** Always resolves without revealing whether the email is registered. */
export async function requestPasswordReset(email: string) {
  const user = await db.user.findUnique({ where: { email }, select: { id: true, name: true } });
  if (!user) return;

  // Invalidate earlier unused tokens.
  await db.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } });

  const token = generateToken();
  await db.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + RESET_TOKEN_MINUTES * 60 * 1000),
    },
  });

  const link = `${env.APP_URL}/reset-password?token=${encodeURIComponent(token)}`;
  await sendMail({
    to: email,
    subject: "Reset your Lumina password",
    text: `Hi ${user.name},\n\nUse the link below to choose a new password. It expires in ${RESET_TOKEN_MINUTES} minutes.\n\n${link}\n\nIf you didn't ask for this, you can ignore this email.`,
  });
}

export async function resetPassword(token: string, newPassword: string) {
  const record = await db.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!record || record.usedAt || record.expiresAt <= new Date()) {
    throw new AuthError("This reset link is invalid or has expired. Please request a new one.");
  }
  await db.$transaction([
    db.user.update({
      where: { id: record.userId },
      data: { passwordHash: await hashPassword(newPassword) },
    }),
    db.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    // A password reset signs out every device.
    db.session.deleteMany({ where: { userId: record.userId } }),
    db.auditLog.create({ data: { userId: record.userId, action: "auth.password_reset" } }),
  ]);
  return { userId: record.userId };
}

export async function changePassword(userId: string, current: string, next: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
  if (!(await verifyPassword(current, user.passwordHash))) {
    throw new AuthError("Your current password is incorrect", "current");
  }
  await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next) } });
  await db.auditLog.create({ data: { userId, action: "auth.password_change" } });
}

/** Permanently deletes the user and (via cascades) every row they own. */
export async function deleteAccount(userId: string, password: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
  if (!(await verifyPassword(password, user.passwordHash))) {
    throw new AuthError("Your password is incorrect", "password");
  }
  await db.user.delete({ where: { id: userId } });
  // Remove every stored file (images etc.) — keys are always prefixed with the user id.
  await storage()
    .deletePrefix(`${userId}/`)
    .catch((e) => console.error("[auth] storage cleanup failed for deleted user", userId, e));
}
