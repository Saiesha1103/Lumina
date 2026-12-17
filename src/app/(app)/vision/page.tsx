import type { Metadata } from "next";
import { ArrowRight, Info } from "lucide-react";
import { requireUser } from "@/server/auth/dal";
import { listCategoriesWithGoals } from "@/server/vision/service";
import { getBoard } from "@/server/vision/board";
import { aiConfigured } from "@/server/ai/client";
import { PageHeader } from "@/components/shell/page-header";
import { AreaCard } from "@/components/vision/area-card";
import { NewCategoryCard } from "@/components/vision/category-forms";
import { GenerateBoardButton } from "@/components/vision/board-actions";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "Vision Board" };

export default async function VisionPage({ searchParams }: PageProps<"/vision">) {
  const user = await requireUser();
  const [categories, board, { deleted }] = await Promise.all([
    listCategoriesWithGoals(user.id, user.planYear),
    getBoard(user.id, user.planYear),
    searchParams,
  ]);
  const totalGoals = categories.reduce((n, c) => n + c.goals.length, 0);
  const aiReady = aiConfigured();

  return (
    <>
      <PageHeader
        kicker={`Dream · ${user.planYear}`}
        title={`What do you want from ${user.planYear}?`}
        description="Write your goals in your own words, in any area that matters to you. Lumina turns them into a plan and a vision board."
        actions={
          board ? (
            <LinkButton href="/vision/board" variant="outline" size="md">
              View my board <ArrowRight className="size-4" />
            </LinkButton>
          ) : undefined
        }
      />

      {deleted && <p className="mt-6 text-sm text-muted" role="status">Goal removed.</p>}
      {!aiReady && (
        <p className="mt-6 flex items-start gap-2 rounded-2xl border border-line bg-card/70 px-4 py-3 text-sm text-body">
          <Info className="mt-0.5 size-4 shrink-0 text-cherry" aria-hidden />
          You can add goals now. Plans and the vision board need the AI connection, which hasn’t been set up on this server yet.
        </p>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {categories.map((c, i) => (
          <AreaCard
            key={c.id}
            index={i}
            area={{ id: c.id, name: c.name, description: c.description, accent: c.accent, focusAreas: c.focusAreas, userId: c.userId }}
            goals={c.goals.map((g) => ({ id: g.id, title: g.title, status: g.status }))}
          />
        ))}
        <NewCategoryCard />
      </div>

      {/* Sticky call to action */}
      <div className="sticky bottom-24 z-20 mt-10 lg:bottom-6">
        <div className="card flex items-center justify-between gap-3 p-3 pl-5 shadow-lift sm:p-4 sm:pl-6">
          <div>
            <p className="font-serif text-lg text-ink sm:text-xl">
              {totalGoals === 0 ? "Start with one goal" : `${totalGoals} goal${totalGoals === 1 ? "" : "s"} ready`}
            </p>
            <p className="hidden text-sm text-muted md:block">
              {totalGoals === 0
                ? "Even one is enough to begin. You can add more any time."
                : board
                  ? "Added or changed goals? Update your board to include them."
                  : "AI writes a plan for each goal and builds your board with pictures."}
            </p>
          </div>
          {totalGoals > 0 && <GenerateBoardButton label={board ? "Update board" : "Create my board"} size="md" />}
        </div>
      </div>
    </>
  );
}

/** Per-user, request-time content: render on the server for each request. */
export const instant = false;
