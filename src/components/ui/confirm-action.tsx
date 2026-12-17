"use client";

import { useState, useTransition } from "react";
import { Button } from "./button";

/**
 * Two-step destructive action: the first click asks for confirmation inline,
 * the second runs the server action. No browser `confirm()` dialogs.
 */
export function ConfirmAction({
  action,
  label,
  confirmLabel = "Yes, delete",
  prompt = "Are you sure? This can’t be undone.",
  variant = "ghost",
  size = "sm",
  icon,
}: {
  action: () => Promise<unknown>;
  label: string;
  confirmLabel?: string;
  prompt?: string;
  variant?: "ghost" | "outline" | "danger";
  size?: "sm" | "md";
  icon?: React.ReactNode;
}) {
  const [asking, setAsking] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!asking) {
    return (
      <Button type="button" variant={variant} size={size} onClick={() => setAsking(true)}>
        {icon}
        {label}
      </Button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2 animate-fade" role="alertdialog" aria-label={prompt}>
      <span className="text-sm text-danger">{prompt}</span>
      <Button
        type="button"
        variant="danger"
        size="sm"
        loading={pending}
        onClick={() => startTransition(async () => void (await action()))}
      >
        {confirmLabel}
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setAsking(false)} disabled={pending}>
        Cancel
      </Button>
    </span>
  );
}
