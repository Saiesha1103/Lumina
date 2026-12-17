"use client";

import { useActionState } from "react";
import {
  changePasswordAction,
  deleteAccountAction,
  updateAccountAction,
  updatePrivacyAction,
} from "@/server/auth/actions";
import { Field, FormMessage, Toggle } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/button";

export function AccountForm({ name, timezone, planYear, email }: { name: string; timezone: string; planYear: number; email: string }) {
  const [state, action] = useActionState(updateAccountAction, undefined);
  return (
    <form action={action} className="space-y-5">
      <FormMessage state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Name" name="name" defaultValue={state?.values?.name ?? name} required error={state?.fieldErrors?.name} />
        <Field label="Email" name="email_display" defaultValue={email} disabled hint="Email changes arrive in a later phase." />
        <Field label="Time zone" name="timezone" defaultValue={state?.values?.timezone ?? timezone} required hint="IANA name, e.g. Asia/Kolkata" error={state?.fieldErrors?.timezone} />
        <Field label="Planning year" name="planYear" type="number" min={2024} max={2100} defaultValue={state?.values?.planYear ?? planYear} required error={state?.fieldErrors?.planYear} />
      </div>
      <SubmitButton pendingText="Saving…">Save changes</SubmitButton>
    </form>
  );
}

type Privacy = {
  journalAiEnabled: boolean;
  aiPersonalization: boolean;
  shareMedicalWithAi: boolean;
  weeklyJournalReminder: boolean;
  emailNotifications: boolean;
};

export function PrivacyForm({ privacy }: { privacy: Privacy }) {
  const [state, action] = useActionState(updatePrivacyAction, undefined);
  return (
    <form action={action}>
      <FormMessage state={state} />
      <div className="divide-y divide-line">
        <Toggle name="aiPersonalization" defaultChecked={privacy.aiPersonalization} label="Personalised AI planning"
          description="Use your approved goals and lifestyle profile to tailor AI recommendations." />
        <Toggle name="journalAiEnabled" defaultChecked={privacy.journalAiEnabled} label="Allow AI journal reflections"
          description="Off by default. Even when on, an entry is analysed only when you ask for it." />
        <Toggle name="shareMedicalWithAi" defaultChecked={privacy.shareMedicalWithAi} label="Share health notes with AI"
          description="Lets AI consider medical notes for safer nutrition and workout suggestions. Never used for diagnosis." />
        <Toggle name="weeklyJournalReminder" defaultChecked={privacy.weeklyJournalReminder} label="Weekly journaling reminder" />
        <Toggle name="emailNotifications" defaultChecked={privacy.emailNotifications} label="Email notifications" />
      </div>
      <SubmitButton className="mt-4" pendingText="Saving…">Save privacy settings</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(changePasswordAction, undefined);
  return (
    <form action={action} className="space-y-5" key={state?.ok ? "done" : "form"}>
      <FormMessage state={state} />
      <Field label="Current password" name="current" type="password" autoComplete="current-password" error={state?.fieldErrors?.current} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="New password" name="password" type="password" autoComplete="new-password" error={state?.fieldErrors?.password} />
        <Field label="Confirm new password" name="confirm" type="password" autoComplete="new-password" error={state?.fieldErrors?.confirm} />
      </div>
      <SubmitButton variant="outline" pendingText="Updating…">Change password</SubmitButton>
    </form>
  );
}

export function DeleteAccountForm() {
  const [state, action] = useActionState(deleteAccountAction, undefined);
  return (
    <form action={action} className="space-y-5">
      <FormMessage state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Your password" name="password" type="password" autoComplete="current-password" error={state?.fieldErrors?.password} />
        <Field label='Type "DELETE" to confirm' name="confirmText" autoComplete="off" error={state?.fieldErrors?.confirmText} />
      </div>
      <SubmitButton variant="danger" pendingText="Deleting…">Permanently delete my account</SubmitButton>
    </form>
  );
}
