import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  const notice = sp.reset ? "Password updated. Sign in with your new password." : undefined;
  return (
    <>
      <p className="kicker">Welcome back</p>
      <h1 className="mt-3 text-4xl">Sign in to Lumina</h1>
      <p className="mt-3 text-[15px] text-muted">Pick up where you left off.</p>
      <div className="mt-8">
        <LoginForm next={next} notice={notice} />
      </div>
      <p className="mt-8 text-center text-sm text-muted">
        New here?{" "}
        <Link href="/register" className="font-semibold text-cherry hover:text-mocha">Create an account</Link>
      </p>
    </>
  );
}

/** Per-user, request-time content: render on the server for each request. */
export const instant = false;
