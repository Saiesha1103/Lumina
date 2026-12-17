import { useId } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/cn";

const control =
  "w-full rounded-xl border border-line bg-card px-4 text-[15px] text-ink placeholder:text-muted/70 transition-colors focus:border-cherry/60 focus:outline-none focus:ring-4 focus:ring-cherry/10 aria-[invalid=true]:border-danger/60";

type FieldProps = {
  label: string;
  name: string;
  error?: string[] | string;
  hint?: string;
  className?: string;
};

export function Field({
  label,
  name,
  error,
  hint,
  className,
  ...input
}: FieldProps & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name">) {
  const id = useId();
  const err = Array.isArray(error) ? error[0] : error;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-semibold text-ink">
        {label}
      </label>
      <input
        id={id}
        name={name}
        aria-invalid={!!err}
        aria-describedby={err ? `${id}-err` : hint ? `${id}-hint` : undefined}
        className={cn(control, "h-12")}
        {...input}
      />
      {err ? (
        <p id={`${id}-err`} className="text-[13px] text-danger">{err}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[13px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function TextArea({
  label,
  name,
  error,
  hint,
  className,
  ...input
}: FieldProps & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "name">) {
  const id = useId();
  const err = Array.isArray(error) ? error[0] : error;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-semibold text-ink">{label}</label>
      <textarea id={id} name={name} aria-invalid={!!err} className={cn(control, "min-h-28 py-3")} {...input} />
      {err ? <p className="text-[13px] text-danger">{err}</p> : hint ? <p className="text-[13px] text-muted">{hint}</p> : null}
    </div>
  );
}

export function Toggle({
  name,
  label,
  description,
  defaultChecked,
}: {
  name: string;
  label: string;
  description?: string;
  defaultChecked?: boolean;
}) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start justify-between gap-6 py-4">
      <span>
        <span className="block text-[15px] font-semibold text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-sm text-muted">{description}</span>}
      </span>
      <span className="relative mt-1 inline-flex shrink-0">
        <input id={id} name={name} type="checkbox" defaultChecked={defaultChecked} className="peer sr-only" />
        <span className="h-6 w-11 rounded-full bg-sand transition-colors peer-checked:bg-cherry peer-focus-visible:ring-4 peer-focus-visible:ring-cherry/20" />
        <span className="absolute left-0.5 top-0.5 size-5 rounded-full bg-card shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

export function FormMessage({ state }: { state?: { ok?: boolean; message?: string } }) {
  if (!state?.message) return null;
  const Icon = state.ok ? CheckCircle2 : AlertCircle;
  return (
    <div
      role={state.ok ? "status" : "alert"}
      className={cn(
        "flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm animate-fade",
        state.ok ? "bg-success/10 text-success" : "bg-danger/8 text-danger",
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{state.message}</span>
    </div>
  );
}
