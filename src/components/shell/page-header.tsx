import { cn } from "@/lib/cn";

export function PageHeader({
  kicker,
  title,
  description,
  actions,
  className,
}: {
  kicker?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="max-w-2xl">
        {kicker && <p className="kicker">{kicker}</p>}
        <h1 className="mt-2 text-[2.1rem] leading-[1.1] sm:text-5xl">{title}</h1>
        {description && <p className="mt-3 text-[15px] leading-relaxed text-muted sm:text-base">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </header>
  );
}

/** Honest placeholder for sections scheduled in a later build phase (no fake buttons). */
export function UpcomingSection({ phase, items }: { phase: number; items: string[] }) {
  return (
    <section className="card mt-10 p-6 sm:p-8">
      <p className="kicker text-muted">In development · Phase {phase}</p>
      <ul className="mt-4 grid gap-x-8 gap-y-2.5 text-[15px] text-body sm:grid-cols-2">
        {items.map((i) => (
          <li key={i} className="flex gap-3">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-rose" aria-hidden />
            {i}
          </li>
        ))}
      </ul>
    </section>
  );
}
