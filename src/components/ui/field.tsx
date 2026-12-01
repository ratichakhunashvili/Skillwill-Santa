import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

/** Label + control + hint + written error next to the affected field. `id` must match the control's id. */
export function Field({
  id,
  label,
  hint,
  error,
  optionalLabel,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  /** Pass the Georgian "optional" label to mark non-required fields. */
  optionalLabel?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between gap-2 text-base font-bold">
        <span>{label}</span>
        {optionalLabel ? <span className="text-meta font-normal text-muted">{optionalLabel}</span> : null}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="mt-1.5 text-meta text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 flex items-start gap-1.5 text-meta font-bold text-berry">
          <CircleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

/** Form-level error, written out next to the action it belongs to. */
export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg border-2 border-berry bg-snow px-3 py-2.5 text-base font-bold text-berry">
      <CircleAlert size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}
