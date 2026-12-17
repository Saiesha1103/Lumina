/* eslint-disable @next/next/no-img-element -- remote stock images with attribution */
import Link from "next/link";
import { cn } from "@/lib/cn";

type Item = {
  id: string;
  type: "IMAGE" | "QUOTE" | "HEADING" | "NOTE";
  imageUrl: string | null;
  attribution: string | null;
  text: string | null;
  style: unknown;
  goal: { id: string; title: string } | null;
};

type Style = { rows?: number; cols?: number; tone?: string; font?: string };

const TONES: Record<string, string> = {
  cream: "bg-card text-ink",
  blush: "bg-sand text-mocha",
  cherry: "bg-cherry text-card",
  ink: "bg-ink text-canvas",
};

const FONTS: Record<string, string> = {
  script: "font-serif italic text-2xl sm:text-[1.7rem] leading-tight",
  caps: "font-sans uppercase tracking-[0.28em] text-xs sm:text-sm font-semibold leading-relaxed",
  serif: "font-serif text-xl sm:text-2xl leading-snug",
  type: "font-mono text-base sm:text-lg leading-snug",
};

/** Mood-board collage: photos, affirmations and words in a dense editorial grid. */
export function Collage({ items }: { items: Item[] }) {
  return (
    <div className="grid grid-flow-row-dense auto-rows-[92px] grid-cols-2 gap-2 sm:auto-rows-[104px] sm:grid-cols-4 lg:grid-cols-6 print:grid-cols-6 print:auto-rows-[80px]">
      {items.map((item) => {
        const s = (item.style ?? {}) as Style;
        const span = { gridRow: `span ${s.rows ?? 1}`, gridColumn: `span ${Math.min(s.cols ?? 1, 2)}` };

        if (item.type === "IMAGE" && item.imageUrl) {
          const inner = (
            <>
              <img src={item.imageUrl} alt={item.text ?? ""} loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
              <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/75 to-transparent p-3 pt-8 text-left opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                {item.goal && <span className="block text-sm font-semibold text-card">{item.goal.title}</span>}
                {item.attribution && <span className="block truncate text-[10px] text-card/80">{item.attribution}</span>}
              </span>
            </>
          );
          return item.goal ? (
            <Link key={item.id} href={`/vision/goals/${item.goal.id}`} style={span} className="group relative overflow-hidden rounded-md bg-sand">
              {inner}
            </Link>
          ) : (
            <div key={item.id} style={span} className="group relative overflow-hidden rounded-md bg-sand">{inner}</div>
          );
        }

        if (item.type === "HEADING") {
          return (
            <div key={item.id} style={span} className="grid place-items-center rounded-md border border-line bg-card p-5 text-center">
              <p className="font-sans text-sm font-semibold uppercase leading-[2.1] tracking-[0.32em] text-ink sm:text-base">{item.text}</p>
            </div>
          );
        }

        const tone = TONES[s.tone ?? "cream"] ?? TONES.cream;
        const font = item.type === "NOTE" ? FONTS[s.font === "caps" ? "caps" : "script"] : FONTS[s.font ?? "serif"] ?? FONTS.serif;
        return (
          <div key={item.id} style={span} className={cn("grid place-items-center rounded-md p-4 text-center", tone)}>
            <p className={font}>{item.type === "QUOTE" && s.font === "type" ? `${item.text?.replace(/\.$/, "")}.` : item.text}</p>
          </div>
        );
      })}
    </div>
  );
}
