import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Create your account" };

export default function RegisterPage() {
  return (
    <>
      <p className="kicker">Begin with a dream</p>
      <h1 className="mt-3 text-4xl">Create your Lumina</h1>
      <p className="mt-3 text-[15px] text-muted">
        In a few minutes you’ll describe the year you want. We’ll help you turn it into a plan.
      </p>
      <div className="mt-8">
        <RegisterForm />
      </div>
      <p className="mt-8 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-cherry hover:text-mocha">Sign in</Link>
      </p>
    </>
  );
}
