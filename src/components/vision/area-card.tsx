"use client";

import Link from "next/link";
import { useActionState, useRef, useTransition } from "react";
import { Loader2, Plus, Trash2, X } from "lucide-react";
import { addGoalAction, deleteCategoryAction, deleteGoalAction } from "@/server/vision/actions";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { cn } from "@/lib/cn";

type AreaGoal = { id: string; title: string; status: string };
type Area = { id: string; name: string; description: string; accent: string; focusAreas: string[]; userId: string | null };

/** One life area: its goals as a short list and a single line to add another. */
export function AreaCard({ area, goals, index }: { area: Area; goals: AreaGoal[]; index: number }) {
  const [state, action, pending] = useActionState(addGoalAction.bind(null, area.id), undefined);
  const input = useRef<HTMLInputElement>(null);
  const ideas = area.focusAreas.slice(0, 4);

  return (
    <section className="card relative flex flex-col overflow-hidden p-6" aria-labelledby={`area-${area.id}`}>
      <div className="absolute inset-x-0 top-0 h-1" style={{ background: area.accent }} aria-hidden />
      <div className="flex items-start justify-between gap-3">
        <p className="kicker" style={{ color: area.accent }}>
          {area.userId ? "Your area" : String(index + 1).padStart(2, "0")}
        </p>
        {area.userId && (
          <ConfirmAction
            action={() => deleteCategoryAction(area.id)}
            label=""
            icon={<Trash2 className="size-4" aria-label={`Delete ${area.name}`} />}
            prompt="Delete area and its goals?"
          />
        )}
      </div>
      <h2 id={`area-${area.id}`} className="mt-2 text-2xl">{area.name}</h2>
      <p className="mt-1 text-sm text-muted">{area.description}</p>

      {goals.length > 0 && (
        <ul className="mt-5 space-y-1.5">
          {goals.map((g) => (
            <GoalRow key={g.id} goal={g} />
          ))}
        </ul>
      )}

      <form action={action} className="mt-auto pt-5">
        <div className="flex items-center gap-2 rounded-full border border-line bg-canvas/60 py-1 pl-4 pr-1 focus-within:border-rose focus-within:ring-2 focus-within:ring-rose/25">
          <input
            ref={input}
            name="title"
            maxLength={120}
            required
            autoComplete="off"
            defaultValue={state?.ok === false ? state.values?.title : undefined}
            key={state?.ok ? `ok-${goals.length}` : "edit"}
            placeholder={goals.length ? "Add another goal" : `e.g. ${ideas[0] ?? "Something you want this year"}`}
            aria-label={`Add a goal for ${area.name}`}
            className="min-w-0 flex-1 bg-transparent py-1.5 text-[15px] text-ink outline-none placeholder:text-muted/80"
          />
          <button
            type="submit"
            disabled={pending}
            className="grid size-9 shrink-0 place-items-center rounded-full bg-cherry text-card transition-colors hover:bg-mocha disabled:opacity-60"
            aria-label="Add goal"
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
          </button>
        </div>
        {state?.ok === false && <p className="mt-2 text-sm text-danger" role="alert">{state.message}</p>}
        {goals.length === 0 && ideas.length > 1 && (
          <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Ideas">
            {ideas.map((idea) => (
              <button
                key={idea}
                type="button"
                onClick={() => {
                  if (!input.current) return;
                  input.current.value = idea;
                  input.current.focus();
                }}
                className="rounded-full bg-sand/60 px-3 py-1 text-xs font-medium text-body transition-colors hover:bg-sand hover:text-ink"
              >
                {idea}
              </button>
            ))}
          </div>
        )}
      </form>
    </section>
  );
}

function GoalRow({ goal }: { goal: AreaGoal }) {
  const [pending, start] = useTransition();
  return (
    <li className={cn("group flex items-center gap-2 rounded-lg px-1 py-1 transition-opacity", pending && "opacity-40")}>
      <span className={cn("size-1.5 shrink-0 rounded-full", goal.status === "ACHIEVED" ? "bg-success" : "bg-rose")} aria-hidden />
      <Link href={`/vision/goals/${goal.id}`} className={cn("min-w-0 flex-1 line-clamp-2 text-[15px] text-ink hover:text-cherry", goal.status === "ACHIEVED" && "text-muted line-through")}>
        {goal.title}
      </Link>
      <button
        type="button"
        onClick={() => start(() => deleteGoalAction(goal.id, { stay: true }))}
        className="grid size-7 shrink-0 place-items-center rounded-full text-muted opacity-60 transition hover:bg-sand-soft hover:text-danger group-hover:opacity-100"
        aria-label={`Remove “${goal.title}”`}
      >
        <X className="size-3.5" />
      </button>
    </li>
  );
}
