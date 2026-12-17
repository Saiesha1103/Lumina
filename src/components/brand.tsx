import Link from "next/link";
import { cn } from "@/lib/cn";

/** Wordmark: a simple geometric "aperture" mark + serif name. */
export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5 text-ink", className)} aria-label="Lumina home">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <circle cx="16" cy="16" r="15" fill="#38252B" />
        <circle cx="16" cy="16" r="9" fill="none" stroke="#E8D4CA" strokeWidth="1.5" />
        <circle cx="20" cy="12" r="3.2" fill="#C78E88" />
      </svg>
      <span className="font-serif text-[22px] font-medium tracking-tight">Lumina</span>
    </Link>
  );
}

export const PHILOSOPHY = ["Dream", "Define", "Plan", "Execute", "Reflect", "Grow"] as const;
