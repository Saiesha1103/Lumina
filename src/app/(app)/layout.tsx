import Link from "next/link";
import { LogOut, Settings } from "lucide-react";
import { Logo } from "@/components/brand";
import { BottomNav, SideNav } from "@/components/shell/nav";
import { requireUser } from "@/server/auth/dal";
import { logoutAction } from "@/server/auth/actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const initials = user.name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh print:!hidden flex-col border-r border-line/70 px-4 py-6 lg:flex">
        <Logo href="/home" className="px-3" />
        <p className="mt-6 px-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-muted">
          Your {user.planYear}
        </p>
        <div className="mt-3 flex-1">
          <SideNav />
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-card/60 p-3">
          <span className="grid size-10 place-items-center rounded-full bg-sand font-serif text-ink">{initials}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="grid size-9 place-items-center rounded-full text-muted hover:bg-sand-soft hover:text-ink"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line/70 bg-canvas/85 px-5 py-3 backdrop-blur-lg lg:hidden print:hidden">
        <Logo href="/home" />
        <Link
          href="/settings"
          aria-label="Settings"
          className="grid size-10 place-items-center rounded-full bg-sand font-serif text-sm text-ink"
        >
          {initials || <Settings className="size-4" />}
        </Link>
      </header>

      <main className="min-w-0 px-5 pb-28 pt-6 sm:px-8 lg:px-12 lg:pb-16 lg:pt-10 print:p-0">
        <div className="mx-auto max-w-6xl animate-rise">{children}</div>
      </main>

      <div className="print:hidden">
        <BottomNav />
      </div>
    </div>
  );
}

/** Per-user, request-time content: render on the server for each request. */
export const instant = false;
