import { Logo, PHILOSOPHY } from "@/components/brand";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Editorial panel */}
      <aside className="relative hidden overflow-hidden bg-ink p-12 text-card lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 opacity-90" aria-hidden>
          <div className="absolute -right-24 -top-24 size-[28rem] rounded-full bg-mocha/70 blur-3xl" />
          <div className="absolute -bottom-32 left-10 size-[24rem] rounded-full bg-cherry/40 blur-3xl" />
          <div className="absolute right-16 top-1/3 h-72 w-56 rotate-3 rounded-[2rem] border border-sand/20" />
          <div className="absolute right-28 top-[38%] h-72 w-56 -rotate-2 rounded-[2rem] bg-sand/10 backdrop-blur" />
        </div>
        <Logo className="relative text-card [&_span]:text-card" />
        <div className="relative max-w-md">
          <p className="kicker text-rose">A year, designed by you</p>
          <h2 className="mt-5 font-serif text-5xl leading-[1.05] text-card">
            Turn the life you imagine into the day you live.
          </h2>
          <ol className="mt-10 flex flex-wrap gap-x-3 gap-y-2 text-sm text-sand/80">
            {PHILOSOPHY.map((step, i) => (
              <li key={step} className="flex items-center gap-3">
                <span>{step}</span>
                {i < PHILOSOPHY.length - 1 && <span className="text-rose" aria-hidden>→</span>}
              </li>
            ))}
          </ol>
        </div>
        <p className="relative text-xs text-sand/50">Your journal and plans are private to your account.</p>
      </aside>

      {/* Form column */}
      <main className="flex flex-col px-6 py-8 sm:px-12">
        <Logo className="lg:hidden" />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10 animate-rise">
          {children}
        </div>
      </main>
    </div>
  );
}
