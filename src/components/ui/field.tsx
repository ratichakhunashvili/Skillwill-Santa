import type { ReactNode } from "react";

/** Label + control + hint + inline error. `id` must match the control's id. */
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
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between gap-2 text-sm font-semibold text-white">
        <span>{label}</span>
        {optionalLabel ? <span className="text-xs font-normal text-muted">{optionalLabel}</span> : null}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm font-medium text-brand">
          {error}
        </p>
      ) : null}
    </div>
  );
}
