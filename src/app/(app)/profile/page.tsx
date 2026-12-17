import type { Metadata } from "next";
import { requireUser } from "@/server/auth/dal";
import { PageHeader, UpcomingSection } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Lifestyle Profile" };

const SECTIONS = [
  ["A", "Basic profile", "Age, location, height, activity level"],
  ["B", "Daily routine", "Wake, sleep, meals, free time, fixed commitments"],
  ["C", "Study & work", "Classes, office hours, deadlines, commute"],
  ["D", "Fitness", "Level, equipment, preferred days and exercises"],
  ["E", "Diet", "Diet type, allergies, favourites, budget"],
  ["F", "Preferences", "Productive hours, learning style, hobbies, self-care"],
];

export default async function ProfilePage() {
  await requireUser();
  return (
    <>
      <PageHeader
        kicker="Define"
        title="Lifestyle & personalisation"
        description="So that every plan fits the life you actually live. Edit it whenever things change."
      />
      <section className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map(([k, t, d]) => (
          <div key={k} className="card p-6">
            <span className="font-serif text-3xl text-rose">{k}</span>
            <h2 className="mt-3 text-xl">{t}</h2>
            <p className="mt-1.5 text-sm text-muted">{d}</p>
          </div>
        ))}
      </section>
      <UpcomingSection
        phase={5}
        items={[
          "Recurring weekly schedules with different routines per day",
          "Fixed commitments (college, office, gym, travel)",
          "Optional, separately consented medical notes for safety",
          "Personalised nutrition plan, food log and workout planner",
        ]}
      />
    </>
  );
}

/** Per-user, request-time content: render on the server for each request. */
export const instant = false;
