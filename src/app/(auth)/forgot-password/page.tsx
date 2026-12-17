import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <p className="kicker">Account recovery</p>
      <h1 className="mt-3 text-4xl">Reset your password</h1>
      <p className="mt-3 text-[15px] text-muted">
        Enter the email you signed up with and we’ll send you a secure link.
      </p>
      <div className="mt-8">
        <ForgotPasswordForm />
      </div>
      <p className="mt-8 text-center text-sm text-muted">
        <Link href="/login" className="font-semibold text-cherry hover:text-mocha">Back to sign in</Link>
      </p>
    </>
  );
}
