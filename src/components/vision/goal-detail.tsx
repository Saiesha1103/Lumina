"use client";
/* eslint-disable @next/next/no-img-element -- remote stock images with attribution */

import { useActionState, useState, useTransition } from "react";
import { Check, PencilLine, X } from "lucide-react";
import { removeImageAction, renameGoalAction } from "@/server/vision/actions";
import { Button, SubmitButton } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export function GoalTitle({ goalId, title }: { goalId: string; title: string }) {
  const [editing, setEditing] = useState(false);
  const [state, action] = useActionState(async (prev: Awaited<ReturnType<typeof renameGoalAction>> | undefined, fd: FormData) => {
    const result = await renameGoalAction(goalId, prev, fd);
    if (result?.ok) setEditing(false);
    return result;
  }, undefined);

  if (!editing) {
    return (
      <div className="group mt-2 flex items-start gap-3">
        <h1 className="text-4xl sm:text-5xl">{title}</h1>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="mt-2 grid size-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-sand-soft hover:text-ink"
          aria-label="Edit goal"
        >
          <PencilLine className="size-4" />
        </button>
      </div>
    );
  }
  return (
    <form action={action} className="mt-2">
      <div className="flex items-center gap-2">
        <input
          name="title"
          defaultValue={state?.values?.title ?? title}
          maxLength={120}
          required
          autoFocus
          aria-label="Goal"
          className="min-w-0 flex-1 rounded-2xl border border-line bg-card px-4 py-2 font-serif text-3xl text-ink outline-none focus:border-rose focus:ring-2 focus:ring-rose/25"
        />
        <SubmitButton size="sm" aria-label="Save"><Check className="size-4" /></SubmitButton>
        <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)} aria-label="Cancel"><X className="size-4" /></Button>
      </div>
      {state?.ok === false && <p className="mt-2 text-sm text-danger" role="alert">{state.message}</p>}
      <p className="mt-2 text-xs text-muted">After changing a goal, update your board to refresh its plan.</p>
    </form>
  );
}

type Img = { id: string; url: string; alt: string | null; attribution: string | null };

export function GoalImages({ images }: { images: Img[] }) {
  const [pending, start] = useTransition();
  const [removing, setRemoving] = useState<string | null>(null);
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {images.map((img) => (
        <li key={img.id} className={cn("group relative aspect-[4/5] overflow-hidden rounded-md bg-sand", pending && removing === img.id && "opacity-40")}>
          <img src={img.url} alt={img.alt ?? ""} loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />
          {img.attribution && (
            <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-ink/70 to-transparent px-2 pb-1.5 pt-6 text-[10px] text-card/85">{img.attribution}</span>
          )}
          <button
            type="button"
            onClick={() => {
              setRemoving(img.id);
              start(() => removeImageAction(img.id));
            }}
            className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-card/90 text-ink opacity-0 shadow-soft transition hover:text-danger focus-visible:opacity-100 group-hover:opacity-100"
            aria-label="Remove picture"
          >
            <X className="size-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}
