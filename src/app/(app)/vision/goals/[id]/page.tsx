import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Archive, CheckCircle2, Flag, PauseCircle, PlayCircle, Repeat, ShieldAlert, Trash2 } from "lucide-react";
import { requireUser } from "@/server/auth/dal";
import { getGoal, VisionError } from "@/server/vision/service";
import { getGoalPlan } from "@/server/vision/board";
import { deleteGoalAction, setGoalStatusAction } from "@/server/vision/actions";
import { db } from "@/server/db";
import { GoalImages, GoalTitle } from "@/components/vision/goal-detail";
import { GenerateBoardButton, RefreshImagesButton } from "@/components/vision/board-actions";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { Button } from "@/components/ui/button";
import { STATUS_LABEL } from "@/lib/validation/vision";

export async function generateMetadata({ params }: PageProps<"/vision/goals/[id]">): Promise<Metadata> {
  const user = await requireUser();
  const { id } = await params;
  const goal = await getGoal(user.id, id).catch(() => null);
  return { title: goal?.title ?? "Goal" };
}

const STATUS_ACTIONS = [
  { status: "ACHIEVED", label: "Mark achieved", icon: CheckCircle2 },
  { status: "PAUSED", label: "Pause", icon: PauseCircle },
  { status: "ARCHIVED", label: "Archive", icon: Archive },
  { status: "ACTIVE", label: "Make active", icon: PlayCircle },
] as const;

const MONTH = new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" });

export default async function GoalPage({ params }: PageProps<"/vision/goals/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  let goal;
  try {
    goal = await getGoal(user.id, id);
  } catch (e) {
    if (e instanceof VisionError) notFound();
    throw e;
  }
  const [planRec, milestones] = await Promise.all([
    getGoalPlan(user.id, goal.id),
    db.milestone.findMany({ where: { goalId: goal.id }, orderBy: [{ dueDate: "asc" }, { sortOrder: "asc" }] }),
  ]);
  const plan = planRec?.plan;
  const { category } = goal;

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/vision/board" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Vision board
      </Link>

      <header className="mt-6">
        <p className="kicker" style={{ color: category.accent }}>
          {category.name} · {STATUS_LABEL[goal.status]}
        </p>
        <GoalTitle goalId={goal.id} title={goal.title} />
        {plan?.affirmation && <p className="mt-3 font-serif text-xl italic text-cherry">“{plan.affirmation}”</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          {STATUS_ACTIONS.filter((a) => a.status !== goal.status).map(({ status, label, icon: Icon }) => (
            <form key={status} action={setGoalStatusAction.bind(null, goal.id, status)}>
              <Button type="submit" variant="outline" size="sm">
                <Icon className="size-4" /> {label}
              </Button>
            </form>
          ))}
        </div>
      </header>

      {plan ? (
        <div className="mt-10 space-y-6">
          <section className="card p-6 sm:p-8">
            <p className="kicker">The plan</p>
            <p className="mt-3 text-lg leading-relaxed text-ink">{plan.summary}</p>

            <h2 className="mt-8 text-xl">This week</h2>
            <ol className="mt-3 space-y-2">
              {plan.firstSteps.map((s, i) => (
                <li key={i} className="flex gap-3 text-body">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-sand text-xs font-semibold text-mocha">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>

            <h2 className="mt-8 text-xl">Weekly habit</h2>
            <p className="mt-3 flex items-center gap-3 rounded-xl bg-sand-soft px-4 py-3 text-ink">
              <Repeat className="size-4 shrink-0 text-cherry" aria-hidden /> {plan.weeklyHabit}
            </p>

            {milestones.length > 0 && (
              <>
                <h2 className="mt-8 text-xl">Milestones</h2>
                <ol className="mt-4 space-y-4 border-l border-sand pl-6">
                  {milestones.map((m) => (
                    <li key={m.id} className="relative">
                      <span className="absolute -left-[31px] top-1 grid size-4 place-items-center rounded-full bg-card ring-2 ring-rose" aria-hidden>
                        <Flag className="size-2.5 text-cherry" />
                      </span>
                      {m.dueDate && <p className="text-xs font-semibold uppercase tracking-wider text-muted">{MONTH.format(m.dueDate)}</p>}
                      <p className="text-ink">{m.title}</p>
                    </li>
                  ))}
                </ol>
              </>
            )}

            {plan.caution && (
              <p className="mt-8 flex gap-3 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-body">
                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden /> {plan.caution}
              </p>
            )}
            <p className="mt-6 text-xs text-muted">Suggestions from AI, not professional advice. Adjust anything that doesn’t fit your life.</p>
          </section>

          <section className="card p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl">On your board</h2>
              <RefreshImagesButton goalId={goal.id} />
            </div>
            <div className="mt-5">
              {goal.images.length > 0 ? (
                <GoalImages images={goal.images} />
              ) : (
                <p className="text-sm text-muted">No pictures yet — try “New pictures”.</p>
              )}
            </div>
          </section>
        </div>
      ) : (
        <section className="card mt-10 flex flex-col items-start gap-4 p-6 sm:p-8">
          <h2 className="text-2xl">No plan yet</h2>
          <p className="text-body">Create or update your vision board and Lumina will write a plan and find pictures for this goal.</p>
          <GenerateBoardButton label="Update my board" size="md" />
        </section>
      )}

      <section className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-card)] border border-line p-6">
        <div>
          <h2 className="text-lg">Remove this goal</h2>
          <p className="mt-1 text-sm text-muted">Deletes the goal, its plan and its pictures.</p>
        </div>
        <ConfirmAction action={deleteGoalAction.bind(null, goal.id, undefined)} label="Delete goal" icon={<Trash2 className="size-4" />} variant="outline" />
      </section>
    </div>
  );
}

/** Per-user, request-time content: render on the server for each request. */
export const instant = false;
