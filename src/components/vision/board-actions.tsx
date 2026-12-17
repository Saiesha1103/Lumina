"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { Images, Printer, Sparkles } from "lucide-react";
import { generateBoardAction, refreshImagesAction } from "@/server/vision/actions";
import { Button, SubmitButton } from "@/components/ui/button";
import { cn } from "@/lib/cn";

const STEPS = ["Reading your goals…", "Writing a plan for each one…", "Finding pictures that fit…", "Arranging your board…"];

/** Full-screen progress while the board is generated (it takes up to a minute). */
function Progress() {
  const { pending } = useFormStatus();
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 9000);
    return () => {
      clearInterval(t);
      setStep(0);
    };
  }, [pending]);
  if (!pending) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-canvas/90 p-6 backdrop-blur-sm animate-fade" role="status" aria-live="polite">
      <div className="max-w-sm text-center">
        <Sparkles className="mx-auto size-8 animate-pulse text-cherry" aria-hidden />
        <p className="mt-5 font-serif text-3xl text-ink">Creating your vision board</p>
        <p className="mt-3 text-body">{STEPS[step]}</p>
        <div className="mx-auto mt-6 flex w-40 gap-1.5" aria-hidden>
          {STEPS.map((_, i) => (
            <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors duration-700", i <= step ? "bg-cherry" : "bg-sand")} />
          ))}
        </div>
        <p className="mt-6 text-xs text-muted">This usually takes under a minute.</p>
      </div>
    </div>
  );
}

export function GenerateBoardButton({
  label = "Create my vision board",
  variant = "primary",
  size = "lg",
}: {
  label?: string;
  variant?: "primary" | "outline";
  size?: "md" | "lg" | "sm";
}) {
  const [state, action] = useActionState(generateBoardAction, undefined);
  return (
    <form action={action} className="flex flex-col items-stretch gap-2 sm:items-end">
      <SubmitButton variant={variant} size={size} pendingText="Creating…">
        <Sparkles className="size-4" /> {label}
      </SubmitButton>
      {state?.ok === false && <p className="max-w-sm text-sm text-danger sm:text-right" role="alert">{state.message}</p>}
      <Progress />
    </form>
  );
}

export function RefreshImagesButton({ goalId = null, label = "New pictures" }: { goalId?: string | null; label?: string }) {
  const [state, action] = useActionState(refreshImagesAction.bind(null, goalId), undefined);
  return (
    <form action={action} className="inline-flex items-center gap-2">
      <SubmitButton variant="outline" size="sm" pendingText="Finding…">
        <Images className="size-4" /> {label}
      </SubmitButton>
      {state?.message && (
        <span className={cn("text-sm", state.ok ? "text-success" : "text-danger")} role="status">{state.message}</span>
      )}
    </form>
  );
}

export function PrintButton() {
  return (
    <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
      <Printer className="size-4" /> Print / save PDF
    </Button>
  );
}
