import { io } from "next/cache";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { requireUser } from "@/server/auth/dal";
import { db } from "@/server/db";
import { PageHeader } from "@/components/shell/page-header";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Today" };

const JOURNEY = [
  { step: "VISION", label: "Dream", title: "Describe your vision", href: "/vision", text: "Seven areas of life. Write only what matters to you." },
  { step: "PROFILE", label: "Define", title: "Share your lifestyle", href: "/profile", text: "Your routine, commitments, food and fitness — so plans are realistic." },
  { step: "ROADMAP", label: "Plan", title: "Approve your roadmap", href: "/planner", text: "AI strategies, nutrition and workouts you can edit or reject." },
  { step: "COMPLETE", label: "Execute", title: "Live it daily", href: "/planner", text: "A gentle daily schedule and a 365-day task calendar." },
] as const;

function greeting(tz: string) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: tz }).format(new Date()));
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export default async function HomePage() {
  const user = await requireUser();
  await io(); // greeting, date and day counts are request-time
  const [goalCount, journalCount] = await Promise.all([
    db.goal.count({ where: { userId: user.id, year: user.planYear } }),
    db.journalEntry.count({ where: { userId: user.id } }),
  ]);
  const currentIndex = JOURNEY.findIndex((j) => j.step === user.onboardingStep);
  const today = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: user.timezone }).format(new Date());

  return (
    <>
      <PageHeader
        kicker={today}
        title={<>{greeting(user.timezone)}, <em className="font-serif italic text-cherry">{user.name.split(" ")[0]}</em>.</>}
        description={`This is your ${user.planYear}. Let's shape it one considered step at a time.`}
      />

      <section className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4" aria-label="Your journey">
        {JOURNEY.map((j, i) => {
          const done = i < currentIndex;
          const current = i === currentIndex;
          return (
            <Link
              key={j.step}
              href={j.href}
              className={cn(
                "card group relative flex flex-col p-6 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lift",
                current && "border-cherry/30 ring-1 ring-cherry/15",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="kicker">{String(i + 1).padStart(2, "0")} · {j.label}</span>
                {done ? (
                  <span className="grid size-6 place-items-center rounded-full bg-success/15 text-success"><Check className="size-3.5" /></span>
                ) : current ? (
                  <span className="rounded-full bg-cherry/10 px-2.5 py-0.5 text-[11px] font-bold text-cherry">Next</span>
                ) : null}
              </div>
              <h2 className="mt-5 text-2xl">{j.title}</h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{j.text}</p>
              <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-ink group-hover:text-cherry">
                {current ? "Continue" : "Open"} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          );
        })}
      </section>

      <section className="mt-10 grid gap-4 sm:grid-cols-3">
        <Stat label="Goals this year" value={goalCount} />
        <Stat label="Journal entries" value={journalCount} />
        <Stat label="Days left in the year" value={daysLeft(user.planYear)} />
      </section>
    </>
  );
}

function daysLeft(year: number) {
  const now = new Date();
  const end = new Date(year, 11, 31);
  const start = new Date(year, 0, 1);
  if (now < start) return 365 + (year % 4 === 0 ? 1 : 0);
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86_400_000));
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-sand/40 p-6">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-2 font-serif text-4xl text-ink">{value}</p>
    </div>
  );
}

/** Per-user, request-time content: render on the server for each request. */
export const instant = false;
