"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/server/db";
import {
  accountSchema,
  changePasswordSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  privacySchema,
  registerSchema,
  resetPasswordSchema,
  type FormState,
} from "@/lib/validation/auth";
import { getSession, requireUser } from "./dal";
import { rateLimit } from "./rate-limit";
import { createSession, destroyCurrentSession, revokeSessions } from "./session";
import * as auth from "./service";

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

const SECRET_FIELDS = new Set(["password", "confirm", "current", "token", "confirmText"]);

/** Non-secret submitted values, echoed back so the form doesn't lose what the user typed. */
function echo(formData?: FormData) {
  if (!formData) return undefined;
  const values: Record<string, string> = {};
  for (const [k, v] of formData) if (typeof v === "string" && !SECRET_FIELDS.has(k) && !k.startsWith("$")) values[k] = v;
  return values;
}

function invalid(error: z.ZodError, formData?: FormData): FormState {
  return { ok: false, fieldErrors: z.flattenError(error).fieldErrors as Record<string, string[]>, values: echo(formData) };
}

function fromAuthError(e: unknown, formData?: FormData): FormState {
  const values = echo(formData);
  if (e instanceof auth.AuthError) {
    return e.field
      ? { ok: false, fieldErrors: { [e.field]: [e.message] }, values }
      : { ok: false, message: e.message, values };
  }
  console.error("[auth] unexpected error", e);
  return { ok: false, message: "Something went wrong. Please try again.", values };
}

function safeNext(next: FormDataEntryValue | null) {
  const v = typeof next === "string" ? next : "";
  return v.startsWith("/") && !v.startsWith("//") ? v : null;
}

export async function registerAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error, formData);
  if (!(await rateLimit(`register:${await clientIp()}`, 10, 3600))) {
    return { ok: false, message: "Too many sign-up attempts. Please try again later." };
  }
  try {
    const user = await auth.registerUser(parsed.data);
    await createSession(user.id);
  } catch (e) {
    return fromAuthError(e, formData);
  }
  redirect("/vision");
}

export async function loginAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error, formData);
  const ip = await clientIp();
  if (
    !(await rateLimit(`login:${ip}`, 20, 900)) ||
    !(await rateLimit(`login:${parsed.data.email}`, 8, 900))
  ) {
    return { ok: false, message: "Too many attempts. Please wait 15 minutes and try again." };
  }
  try {
    const user = await auth.authenticate(parsed.data.email, parsed.data.password);
    await createSession(user.id);
  } catch (e) {
    return fromAuthError(e, formData);
  }
  redirect(safeNext(formData.get("next")) ?? "/home");
}

export async function logoutAction() {
  await destroyCurrentSession();
  redirect("/login");
}

export async function forgotPasswordAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = forgotPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error, formData);
  if (!(await rateLimit(`reset:${await clientIp()}`, 5, 3600))) {
    return { ok: false, message: "Too many requests. Please try again later." };
  }
  try {
    await auth.requestPasswordReset(parsed.data.email);
  } catch (e) {
    return fromAuthError(e, formData);
  }
  return {
    ok: true,
    message: "If an account exists for that email, a reset link is on its way. It expires in 30 minutes.",
  };
}

export async function resetPasswordAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error, formData);
  try {
    await auth.resetPassword(parsed.data.token, parsed.data.password);
  } catch (e) {
    return fromAuthError(e, formData);
  }
  // All sessions were revoked; also drop this browser's now-dead cookie so the
  // proxy doesn't bounce /login → /home → /login and lose the notice.
  await destroyCurrentSession();
  redirect("/login?reset=1");
}

export async function updateAccountAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = accountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error, formData);
  await db.user.update({ where: { id: user.id }, data: parsed.data });
  revalidatePath("/", "layout");
  return { ok: true, message: "Account updated" };
}

export async function updatePrivacyAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = privacySchema.safeParse({
    journalAiEnabled: formData.get("journalAiEnabled") === "on",
    aiPersonalization: formData.get("aiPersonalization") === "on",
    shareMedicalWithAi: formData.get("shareMedicalWithAi") === "on",
    weeklyJournalReminder: formData.get("weeklyJournalReminder") === "on",
    emailNotifications: formData.get("emailNotifications") === "on",
  });
  if (!parsed.success) return invalid(parsed.error, formData);
  await db.privacySettings.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...parsed.data },
    update: parsed.data,
  });
  revalidatePath("/settings");
  return { ok: true, message: "Privacy settings saved" };
}

export async function changePasswordAction(_: FormState, formData: FormData): Promise<FormState> {
  const session = await getSession();
  if (!session) redirect("/login");
  const parsed = changePasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error, formData);
  try {
    await auth.changePassword(session.user.id, parsed.data.current, parsed.data.password);
    await revokeSessions(session.user.id, session.sessionId);
  } catch (e) {
    return fromAuthError(e, formData);
  }
  return { ok: true, message: "Password changed. Other devices have been signed out." };
}

export async function signOutEverywhereAction() {
  const session = await getSession();
  if (!session) redirect("/login");
  await revokeSessions(session.user.id, session.sessionId);
  revalidatePath("/settings");
}

export async function deleteAccountAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = deleteAccountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error, formData);
  try {
    await auth.deleteAccount(user.id, parsed.data.password);
  } catch (e) {
    return fromAuthError(e, formData);
  }
  await destroyCurrentSession();
  redirect("/?deleted=1");
}
