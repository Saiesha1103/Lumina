import { io } from "next/cache";
import type { Metadata } from "next";
import { getSession, requireUser } from "@/server/auth/dal";
import { signOutEverywhereAction, logoutAction } from "@/server/auth/actions";
import { db } from "@/server/db";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { AccountForm, DeleteAccountForm, PasswordForm, PrivacyForm } from "@/components/settings/settings-forms";

export const metadata: Metadata = { title: "Settings" };

function Section({ title, description, children, tone }: { title: string; description?: string; children: React.ReactNode; tone?: "danger" }) {
  return (
    <section className={`card grid gap-6 p-6 sm:p-8 lg:grid-cols-[260px_1fr] ${tone === "danger" ? "border-danger/25" : ""}`}>
      <div>
        <h2 className={`text-xl ${tone === "danger" ? "text-danger" : ""}`}>{title}</h2>
        {description && <p className="mt-1.5 text-sm text-muted">{description}</p>}
      </div>
      <div>{children}</div>
    </section>
  );
}

export default async function SettingsPage() {
  const user = await requireUser();
  const session = await getSession();
  await io();
  const [privacy, sessions] = await Promise.all([
    db.privacySettings.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} }),
    db.session.findMany({
      where: { userId: user.id, expiresAt: { gt: new Date() } },
      orderBy: { lastUsedAt: "desc" },
      select: { id: true, userAgent: true, lastUsedAt: true, createdAt: true },
    }),
  ]);

  return (
    <>
      <PageHeader kicker="Account" title="Settings" description="Your account, your privacy, your data." />
      <div className="mt-10 space-y-5">
        <Section title="Profile" description="How Lumina addresses you and plans your year.">
          <AccountForm name={user.name} email={user.email} timezone={user.timezone} planYear={user.planYear} />
        </Section>

        <Section title="Privacy" description="You decide what AI can see. Journal entries are never analysed automatically.">
          <PrivacyForm privacy={privacy} />
        </Section>

        <Section title="Password" description="Changing your password signs out your other devices.">
          <PasswordForm />
        </Section>

        <Section title="Devices" description={`${sessions.length} active session${sessions.length === 1 ? "" : "s"}.`}>
          <ul className="divide-y divide-line">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-ink">{describeAgent(s.userAgent)}</span>
                  <span className="text-muted">Last active {s.lastUsedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
                </span>
                {s.id === session?.sessionId && (
                  <span className="shrink-0 rounded-full bg-success/12 px-2.5 py-0.5 text-xs font-semibold text-success">This device</span>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            {sessions.length > 1 && (
              <form action={signOutEverywhereAction}>
                <Button variant="outline" size="sm" type="submit">Sign out other devices</Button>
              </form>
            )}
            <form action={logoutAction}>
              <Button variant="ghost" size="sm" type="submit">Sign out</Button>
            </form>
          </div>
        </Section>

        <Section tone="danger" title="Delete account" description="Permanently removes your vision board, plans, progress and journal. This cannot be undone.">
          <DeleteAccountForm />
        </Section>
      </div>
    </>
  );
}

function describeAgent(ua: string | null) {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} on ${os}` : browser;
}

/** Per-user, request-time content: render on the server for each request. */
export const instant = false;
