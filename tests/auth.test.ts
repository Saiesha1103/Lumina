import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { hashToken } from "@/server/auth/crypto";
import * as auth from "@/server/auth/service";
import { registerSchema, resetPasswordSchema } from "@/lib/validation/auth";
import { rateLimit } from "@/server/auth/rate-limit";

const PASSWORD = "correct-horse-9";

async function reset() {
  await db.user.deleteMany();
  await db.rateLimit.deleteMany();
}

beforeEach(reset);
afterAll(async () => {
  await reset();
  await db.$disconnect();
});

describe("validation", () => {
  it("normalises email and enforces password strength", () => {
    const ok = registerSchema.safeParse({ name: "Sam", email: "  Sam@Example.COM ", password: PASSWORD });
    expect(ok.success && ok.data.email).toBe("sam@example.com");
    expect(registerSchema.safeParse({ name: "Sam", email: "sam@example.com", password: "short" }).success).toBe(false);
    expect(registerSchema.safeParse({ name: "Sam", email: "sam@example.com", password: "lettersonly" }).success).toBe(false);
  });

  it("requires matching confirmation on reset", () => {
    const r = resetPasswordSchema.safeParse({ token: "x".repeat(40), password: PASSWORD, confirm: "different1" });
    expect(r.success).toBe(false);
  });
});

describe("registration & login", () => {
  it("creates a user with hashed password and default privacy settings", async () => {
    const { id } = await auth.registerUser({ name: "Sam", email: "sam@example.com", password: PASSWORD, timezone: "Asia/Kolkata" });
    const user = await db.user.findUniqueOrThrow({ where: { id }, include: { privacy: true } });
    expect(user.passwordHash).not.toContain(PASSWORD);
    expect(user.passwordHash.startsWith("$2")).toBe(true);
    expect(user.timezone).toBe("Asia/Kolkata");
    expect(user.onboardingStep).toBe("VISION");
    expect(user.privacy?.journalAiEnabled).toBe(false); // journal AI is opt-in
  });

  it("rejects duplicate emails", async () => {
    await auth.registerUser({ name: "Sam", email: "sam@example.com", password: PASSWORD });
    await expect(auth.registerUser({ name: "Sam 2", email: "sam@example.com", password: PASSWORD })).rejects.toThrow(/already exists/);
  });

  it("authenticates with the right password only, with a generic error", async () => {
    await auth.registerUser({ name: "Sam", email: "sam@example.com", password: PASSWORD });
    await expect(auth.authenticate("sam@example.com", PASSWORD)).resolves.toHaveProperty("id");
    await expect(auth.authenticate("sam@example.com", "wrong-pass-1")).rejects.toThrow("Incorrect email or password");
    await expect(auth.authenticate("nobody@example.com", PASSWORD)).rejects.toThrow("Incorrect email or password");
  });
});

describe("password reset", () => {
  it("issues a single-use, hashed token that resets the password and revokes sessions", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    const { id } = await auth.registerUser({ name: "Sam", email: "sam@example.com", password: PASSWORD });
    await db.session.create({ data: { userId: id, tokenHash: "h1", expiresAt: new Date(Date.now() + 1e9) } });

    await auth.requestPasswordReset("sam@example.com");
    const mail = log.mock.calls.map((c) => String(c[0])).join("\n");
    const token = decodeURIComponent(mail.match(/token=([^\s]+)/)![1]);
    log.mockRestore();

    // Only the hash is stored.
    const stored = await db.passwordResetToken.findFirstOrThrow({ where: { userId: id } });
    expect(stored.tokenHash).toBe(hashToken(token));
    expect(stored.tokenHash).not.toBe(token);

    await auth.resetPassword(token, "brand-new-pass-2");
    await expect(auth.authenticate("sam@example.com", "brand-new-pass-2")).resolves.toBeTruthy();
    expect(await db.session.count({ where: { userId: id } })).toBe(0);

    // Token cannot be reused.
    await expect(auth.resetPassword(token, "another-pass-3")).rejects.toThrow(/invalid or has expired/);
  });

  it("does not reveal unknown emails and rejects expired tokens", async () => {
    await expect(auth.requestPasswordReset("nobody@example.com")).resolves.toBeUndefined();
    const { id } = await auth.registerUser({ name: "Sam", email: "sam@example.com", password: PASSWORD });
    await db.passwordResetToken.create({ data: { userId: id, tokenHash: hashToken("expired-token-value-123"), expiresAt: new Date(Date.now() - 1000) } });
    await expect(auth.resetPassword("expired-token-value-123", "brand-new-pass-2")).rejects.toThrow(/expired/);
  });
});

describe("account management & isolation", () => {
  it("changes password only with the current password", async () => {
    const { id } = await auth.registerUser({ name: "Sam", email: "sam@example.com", password: PASSWORD });
    await expect(auth.changePassword(id, "wrong-pass-1", "next-pass-22")).rejects.toThrow(/incorrect/);
    await auth.changePassword(id, PASSWORD, "next-pass-22");
    await expect(auth.authenticate("sam@example.com", "next-pass-22")).resolves.toBeTruthy();
  });

  it("deletes an account and cascades all owned data, leaving other users intact", async () => {
    const a = await auth.registerUser({ name: "A", email: "a@example.com", password: PASSWORD });
    const b = await auth.registerUser({ name: "B", email: "b@example.com", password: PASSWORD });
    const category = await db.visionCategory.create({
      data: { slug: "test-cat", name: "Test", description: "", icon: "x", accent: "#000", userId: a.id },
    });
    await db.goal.create({ data: { userId: a.id, categoryId: category.id, year: 2027, title: "Learn guitar" } });
    await db.journalEntry.create({ data: { userId: a.id, content: "private", entryDate: new Date() } });
    await db.journalEntry.create({ data: { userId: b.id, content: "b's entry", entryDate: new Date() } });

    await expect(auth.deleteAccount(a.id, "wrong-pass-1")).rejects.toThrow(/incorrect/);
    await auth.deleteAccount(a.id, PASSWORD);

    expect(await db.user.findUnique({ where: { id: a.id } })).toBeNull();
    expect(await db.goal.count({ where: { userId: a.id } })).toBe(0);
    expect(await db.journalEntry.count({ where: { userId: a.id } })).toBe(0);
    expect(await db.journalEntry.count({ where: { userId: b.id } })).toBe(1);
  });
});

describe("rate limiting", () => {
  it("blocks after the limit within a window", async () => {
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await rateLimit("test:key", 3, 60));
    expect(results).toEqual([true, true, true, false]);
  });
});
