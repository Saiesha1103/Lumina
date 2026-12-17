"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  forgotPasswordAction,
  loginAction,
  registerAction,
  resetPasswordAction,
} from "@/server/auth/actions";
import { Field, FormMessage } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/button";

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, action] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="space-y-5" noValidate>
      {notice && !state && <FormMessage state={{ ok: true, message: notice }} />}
      <FormMessage state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={state?.values?.email} error={state?.fieldErrors?.email} />
      <div className="space-y-1.5">
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          error={state?.fieldErrors?.password}
        />
        <Link href="/forgot-password" className="inline-block text-sm font-semibold text-cherry hover:text-mocha">
          Forgot password?
        </Link>
      </div>
      <SubmitButton className="w-full" size="lg" pendingText="Signing in…">Sign in</SubmitButton>
    </form>
  );
}

export function RegisterForm() {
  const [state, action] = useActionState(registerAction, undefined);
  // Capture the browser's time zone at submit time.
  const submit = (fd: FormData) => {
    fd.set("timezone", Intl.DateTimeFormat().resolvedOptions().timeZone);
    return action(fd);
  };
  return (
    <form action={submit} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <Field label="Your name" name="name" autoComplete="name" required defaultValue={state?.values?.name} error={state?.fieldErrors?.name} />
      <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={state?.values?.email} error={state?.fieldErrors?.email} />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        hint="At least 8 characters, with a letter and a number."
        error={state?.fieldErrors?.password}
      />
      <SubmitButton className="w-full" size="lg" pendingText="Creating your space…">Create account</SubmitButton>
      <p className="text-center text-xs leading-relaxed text-muted">
        Your data is private to your account. You can export or delete it at any time.
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPasswordAction, undefined);
  if (state?.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={state?.values?.email} error={state?.fieldErrors?.email} />
      <SubmitButton className="w-full" size="lg" pendingText="Sending…">Send reset link</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPasswordAction, undefined);
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      {state?.fieldErrors?.token && (
        <FormMessage state={{ ok: false, message: "This reset link is malformed. Please request a new one." }} />
      )}
      <input type="hidden" name="token" value={token} />
      <Field
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        hint="At least 8 characters, with a letter and a number."
        error={state?.fieldErrors?.password}
      />
      <Field
        label="Confirm new password"
        name="confirm"
        type="password"
        autoComplete="new-password"
        required
        error={state?.fieldErrors?.confirm}
      />
      <SubmitButton className="w-full" size="lg" pendingText="Saving…">Set new password</SubmitButton>
    </form>
  );
}
