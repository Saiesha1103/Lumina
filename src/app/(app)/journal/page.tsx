import { io } from "next/cache";
import type { Metadata } from "next";
import { requireUser } from "@/server/auth/dal";
import { db } from "@/server/db";
import { PageHeader, UpcomingSection } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Journal" };

export default async function JournalPage() {
  await requireUser();
  await io(); // random featured prompt per visit
  const prompts = await db.journalPrompt.findMany({ orderBy: { sortOrder: "asc" } });
  const byTheme = Map.groupBy(prompts, (p) => p.theme);
  // eslint-disable-next-line react-hooks/purity -- intentionally random per request (after io())
  const featured = prompts[Math.floor(Math.random() * prompts.length)];

  return (
    <>
      <PageHeader kicker="Reflect" title="Journal" description="A quiet, private space. Nobody — including AI — reads it unless you choose." />

      {featured && (
        <figure className="mt-10 rounded-[var(--radius-card)] bg-ink px-8 py-12 text-center sm:px-16">
          <p className="kicker text-rose">Today’s prompt · {featured.theme}</p>
          <blockquote className="mx-auto mt-5 max-w-2xl font-serif text-3xl leading-snug text-card sm:text-4xl">
            “{featured.text}”
          </blockquote>
        </figure>
      )}

      <section className="mt-12">
        <h2 className="text-2xl">All {prompts.length} prompts</h2>
        <div className="mt-6 columns-1 gap-4 sm:columns-2 lg:columns-3">
          {[...byTheme.entries()].map(([theme, list]) => (
            <div key={theme} className="card mb-4 break-inside-avoid p-6">
              <p className="kicker">{theme}</p>
              <ul className="mt-3 space-y-2.5">
                {list.map((p) => (
                  <li key={p.id} className="font-serif text-[17px] leading-snug text-ink">{p.text}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <UpcomingSection
        phase={7}
        items={[
          "Write from any prompt or a completely blank page",
          "Drafts, titles, tags, edit history and search",
          "Browse entries by date; weekly reminder option",
          "Optional AI reflection — only when you enable and request it",
        ]}
      />
    </>
  );
}

/** Per-user, request-time content: render on the server for each request. */
export const instant = false;
