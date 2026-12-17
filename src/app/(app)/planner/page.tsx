import type { Metadata } from "next";
import { requireUser } from "@/server/auth/dal";
import { PageHeader, UpcomingSection } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Planner" };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default async function PlannerPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader
        kicker={`Execute · ${user.planYear}`}
        title="Daily planner & progress"
        description="A realistic hour-by-hour day with room to breathe, and a page for every date of your year."
      />
      <section className="card mt-10 p-6 sm:p-8" aria-label={`${user.planYear} at a glance`}>
        <h2 className="text-xl">{user.planYear} at a glance</h2>
        <div className="mt-6 grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {MONTHS.map((m, mi) => {
            const days = new Date(user.planYear, mi + 1, 0).getDate();
            return (
              <div key={m}>
                <p className="mb-2 text-xs font-semibold text-muted">{m}</p>
                <div className="grid grid-cols-7 gap-[3px]">
                  {Array.from({ length: days }, (_, d) => (
                    <span key={d} className="aspect-square rounded-[3px] bg-sand/60" />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
      <UpcomingSection
        phase={6}
        items={[
          "AI-generated hour-by-hour schedule with buffers and rest",
          "365-day task calendar built from your approved goals",
          "Complete, skip with a reason, edit, reschedule and remind",
          "Daily, weekly, monthly and goal-specific progress — measured honestly",
        ]}
      />
    </>
  );
}

/** Per-user, request-time content: render on the server for each request. */
export const instant = false;
