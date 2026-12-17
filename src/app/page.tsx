import { io } from "next/cache";
import Link from "next/link";
import { ArrowRight, BookOpen, CalendarCheck, Images, UserRound } from "lucide-react";
import { Logo, PHILOSOPHY } from "@/components/brand";
import { LinkButton } from "@/components/ui/button";
import { getCurrentUser } from "@/server/auth/dal";

const PILLARS = [
  { icon: Images, title: "Vision Board", text: "Describe your year across seven areas of life and see it as an editorial, image-rich board." },
  { icon: UserRound, title: "Lifestyle Profile", text: "Your real routine, commitments, food and fitness — the foundation of a plan you can keep." },
  { icon: CalendarCheck, title: "Planner & Tracker", text: "A breathable hour-by-hour day and a 365-day calendar, with honest, goal-specific progress." },
  { icon: BookOpen, title: "Journal", text: "Fifty curated prompts or a blank page. Private by default, always." },
];

export default async function Landing({ searchParams }: PageProps<"/">) {
  const [user, sp] = await Promise.all([getCurrentUser(), searchParams]);
  await io(); // footer year is request-time
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Logo />
        <nav className="flex items-center gap-2">
          {user ? (
            <LinkButton href="/home" size="sm">Open Lumina</LinkButton>
          ) : (
            <>
              <Link href="/login" className="px-3 text-sm font-semibold text-ink hover:text-cherry">Sign in</Link>
              <LinkButton href="/register" size="sm">Get started</LinkButton>
            </>
          )}
        </nav>
      </header>

      {sp.deleted && (
        <p role="status" className="mx-auto max-w-6xl px-6 text-sm text-success">Your account and all of its data have been deleted.</p>
      )}

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-10 lg:grid-cols-[1.1fr_1fr] lg:pt-20">
          <div className="animate-rise">
            <p className="kicker">The life-planning studio</p>
            <h1 className="mt-5 text-5xl leading-[1.02] sm:text-7xl">
              Dream it. <em className="italic text-cherry">Plan</em> it.<br />Live it daily.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">
              Lumina turns what you want from this year into a personalised roadmap, a realistic daily schedule and a
              private space to reflect.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <LinkButton href={user ? "/home" : "/register"} size="lg">
                Begin your year <ArrowRight className="size-4" />
              </LinkButton>
              {!user && <LinkButton href="/login" size="lg" variant="outline">I have an account</LinkButton>}
            </div>
          </div>

          {/* Editorial collage composed from the palette */}
          <div className="relative mx-auto h-[420px] w-full max-w-md animate-fade" aria-hidden>
            <div className="absolute left-0 top-6 h-64 w-48 -rotate-3 rounded-3xl bg-mocha shadow-lift" />
            <div className="absolute right-2 top-0 h-56 w-52 rotate-2 rounded-3xl bg-sand shadow-lift" />
            <div className="absolute bottom-0 left-16 h-60 w-64 rounded-3xl border border-line bg-card p-7 shadow-lift">
              <p className="kicker">Today · 70%</p>
              <p className="mt-3 font-serif text-2xl leading-tight text-ink">Fifteen quiet minutes with the guitar.</p>
              <div className="mt-6 h-1.5 rounded-full bg-sand">
                <div className="h-full w-[70%] rounded-full bg-cherry" />
              </div>
              <ul className="mt-5 space-y-2 text-sm text-muted">
                <li>✓ Morning walk</li>
                <li>✓ Read 20 pages</li>
              </ul>
            </div>
            <div className="absolute right-0 top-40 rounded-full bg-ink px-5 py-2.5 font-serif text-sm italic text-card shadow-lift">
              “Small steps, every day.”
            </div>
          </div>
        </section>

        <section className="border-y border-line bg-card/50">
          <ol className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-6 gap-y-3 px-6 py-6 font-serif text-xl text-ink sm:text-2xl">
            {PHILOSOPHY.map((step, i) => (
              <li key={step} className="flex items-center gap-6">
                <span className={i % 2 ? "italic text-cherry" : ""}>{step}</span>
                {i < PHILOSOPHY.length - 1 && <span className="text-rose" aria-hidden>→</span>}
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-6 py-20 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card p-7">
              <Icon className="size-6 text-cherry" aria-hidden />
              <h2 className="mt-6 text-2xl">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="mx-auto max-w-6xl px-6 pb-10 text-xs text-muted">
        © {new Date().getFullYear()} Lumina. General wellness guidance only — not medical advice.
      </footer>
    </div>
  );
}

/** Per-user, request-time content: render on the server for each request. */
export const instant = false;
