"use client";

import { useActionState, useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import { continueToProfileAction, createCategoryAction } from "@/server/vision/actions";
import { Field, FormMessage } from "@/components/ui/field";
import { Button, SubmitButton } from "@/components/ui/button";

export function NewCategoryCard() {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(async (prev: Awaited<ReturnType<typeof createCategoryAction>> | undefined, fd: FormData) => {
    const result = await createCategoryAction(prev, fd);
    if (result?.ok) setOpen(false);
    return result;
  }, undefined);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-[var(--radius-card)] border-2 border-dashed border-sand p-6 text-center text-muted transition-colors hover:border-rose hover:text-cherry"
      >
        <span className="grid size-11 place-items-center rounded-full bg-sand/60"><Plus className="size-5" /></span>
        <span className="font-serif text-xl text-ink">Add your own area</span>
        <span className="text-sm">Anything that deserves its own space.</span>
      </button>
    );
  }
  return (
    <form action={action} className="card flex min-h-64 flex-col gap-4 p-6 animate-fade">
      <p className="kicker">New category</p>
      <FormMessage state={state} />
      <Field label="Name" name="name" maxLength={60} autoFocus required defaultValue={state?.values?.name} error={state?.fieldErrors?.name} placeholder="e.g. Travel" />
      <Field label="Short description" name="description" maxLength={200} defaultValue={state?.values?.description} placeholder="Optional" />
      <div className="mt-auto flex gap-2">
        <SubmitButton size="sm" pendingText="Creating…">Create</SubmitButton>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
}

export function ContinueToProfile() {
  const [state, action] = useActionState(continueToProfileAction, undefined);
  return (
    <form action={action} className="flex flex-col items-start gap-2 sm:items-end">
      <SubmitButton size="lg" pendingText="Saving…">
        Continue to your lifestyle <ArrowRight className="size-4" />
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
