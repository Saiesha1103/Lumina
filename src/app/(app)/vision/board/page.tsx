import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, PencilLine } from "lucide-react";
import { requireUser } from "@/server/auth/dal";
import { getBoard, type GoalPlan } from "@/server/vision/board";
import { db } from "@/server/db";
import { Collage } from "@/components/vision/collage";
import { GenerateBoardButton, PrintButton, RefreshImagesButton } from "@/components/vision/board-actions";
import { ContinueToProfile } from "@/components/vision/category-forms";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "My vision board" };

export default async function BoardPage() {
  const user = await requireUser();
  const board = await getBoard(user.id, user.planYear);

  if (!board || board.items.length === 0) {
    return (
      <div className="mx-auto max-w-lg py-20 text-center">
        <p className="kicker">Vision board</p>
        <h1 className="mt-3 text-4xl">Your board isn’t made yet</h1>
        <p className="mt-3 text-body">Add a few goals and Lumina will build it for you, pictures and all.</p>
        <LinkButton href="/vision" variant="primary" size="lg" className="mt-8">
          Add my goals <ArrowRight className="size-4" />
        </LinkButton>
      </div>
    );
  }

  const goals = await db.goal.findMany({
    where: { userId: user.id, year: user.planYear, status: { not: "ARCHIVED" } },
    orderBy: [{ category: { sortOrder: "asc" } }, { createdAt: "asc" }],
    select: {
      id: true,
      title: true,
      status: true,
      category: { select: { name: true, accent: true } },
      recommendations: {
        where: { feature: "GOAL_DECOMPOSITION", status: "PENDING" },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { output: true },
      },
    },
  });
  const credits = [...new Set(board.items.map((i) => i.attribution).filter(Boolean))] as string[];

  return (
    <>
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between print:hidden">
        <div>
          <p className="kicker">Vision board · {user.planYear}</p>
          <h1 className="mt-2 text-4xl sm:text-5xl">{board.title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LinkButton href="/vision" variant="outline" size="sm">
            <PencilLine className="size-4" /> Edit goals
          </LinkButton>
          <RefreshImagesButton />
          <PrintButton />
        </div>
      </header>
      <h1 className="hidden font-serif text-3xl print:mb-4 print:block">{board.title}</h1>

      <section className="mt-8" aria-label="Vision board collage">
        <Collage items={board.items} />
      </section>

      <section className="mt-16 print:hidden" aria-labelledby="plan-heading">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="kicker">Define</p>
            <h2 id="plan-heading" className="mt-2 text-3xl">The plan behind it</h2>
            <p className="mt-2 max-w-xl text-body">A realistic first step for every goal. Open one to see its milestones and weekly habit.</p>
          </div>
          {user.onboardingStep === "VISION" && <ContinueToProfile />}
        </div>
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {goals.map((g) => {
            const plan = g.recommendations[0]?.output as GoalPlan | undefined;
            return (
              <li key={g.id}>
                <Link href={`/vision/goals/${g.id}`} className="card group flex h-full flex-col p-6 transition-all hover:-translate-y-0.5 hover:shadow-lift">
                  <p className="kicker" style={{ color: g.category.accent }}>{g.category.name}</p>
                  <h3 className="mt-2 text-xl group-hover:text-cherry">{g.title}</h3>
                  {plan ? (
                    <>
                      <p className="mt-2 text-sm text-body">{plan.summary}</p>
                      {plan.firstSteps[0] && (
                        <p className="mt-4 rounded-xl bg-sand-soft px-4 py-3 text-sm text-ink">
                          <span className="font-semibold">This week: </span>
                          {plan.firstSteps[0]}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-muted">New goal — update your board to get its plan.</p>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="mt-8 flex justify-center">
          <GenerateBoardButton label="Rebuild board and plans" variant="outline" size="md" />
        </div>
      </section>

      {credits.length > 0 && (
        <footer className="mt-12 border-t border-line pt-5 text-[11px] leading-relaxed text-muted print:mt-4">
          <p className="font-semibold">Image credits</p>
          <p>{credits.join(" · ")}</p>
        </footer>
      )}
    </>
  );
}

/** Per-user, request-time content: render on the server for each request. */
export const instant = false;
