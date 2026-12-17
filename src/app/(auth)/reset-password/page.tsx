import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  return (
    <>
      <p className="kicker">Account recovery</p>
      <h1 className="mt-3 text-4xl">Choose a new password</h1>
      {typeof token === "string" && token.length >= 20 ? (
        <>
          <p className="mt-3 text-[15px] text-muted">For your security, this signs you out on all devices.</p>
          <div className="mt-8">
            <ResetPasswordForm token={token} />
          </div>
        </>
      ) : (
        <p className="mt-4 text-[15px] text-muted">
          This link is missing its reset token.{" "}
          <Link href="/forgot-password" className="font-semibold text-cherry">Request a new link</Link>.
        </p>
      )}
    </>
  );
}

/** Per-user, request-time content: render on the server for each request. */
export const instant = false;
