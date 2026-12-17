"use client";

import { Button } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card mx-auto mt-16 max-w-lg p-10 text-center">
      <p className="kicker">Something went wrong</p>
      <h1 className="mt-3 text-3xl">We couldn’t load this page</h1>
      <p className="mt-3 text-sm text-muted">Your data is safe. Please try again in a moment.</p>
      {error.digest && <p className="mt-2 text-xs text-muted">Reference: {error.digest}</p>}
      <Button className="mt-6" onClick={reset}>Try again</Button>
    </div>
  );
}
