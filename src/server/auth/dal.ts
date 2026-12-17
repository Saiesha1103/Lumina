import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { validateSession } from "./session";

/**
 * Data Access Layer entry point. Every server component, action and route handler that
 * touches user data must obtain the user from here — never from client input.
 */
export const getSession = cache(validateSession);

export async function getCurrentUser() {
  return (await getSession())?.user ?? null;
}

export async function requireUser() {
  const user = await getCurrentUser();
  // Clears a stale/expired cookie before landing on /login (avoids a proxy redirect loop).
  if (!user) redirect("/api/auth/signout");
  return user;
}

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;
