import { Logo } from "@/components/brand";
import { LinkButton } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="text-center">
        <Logo />
        <p className="kicker mt-10">404</p>
        <h1 className="mt-3 text-4xl">This page wandered off</h1>
        <p className="mt-3 text-muted">Let’s get you back to your year.</p>
        <LinkButton href="/home" className="mt-8">Go to Today</LinkButton>
      </div>
    </main>
  );
}
