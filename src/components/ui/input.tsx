import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

const control =
  "block w-full min-w-0 rounded-lg border bg-surface-2 px-3.5 text-base text-white placeholder:text-muted/70 " +
  "focus:border-white focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-white/40 " +
  "disabled:opacity-60";

type Invalid = { invalid?: boolean };

export function Input({ invalid, className = "", ...props }: InputHTMLAttributes<HTMLInputElement> & Invalid) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={`${control} min-h-12 py-2.5 ${invalid ? "border-brand" : "border-line"} ${className}`}
      {...props}
    />
  );
}

export function Textarea({ invalid, className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & Invalid) {
  return (
    <textarea
      aria-invalid={invalid || undefined}
      className={`${control} min-h-24 resize-y py-2.5 ${invalid ? "border-brand" : "border-line"} ${className}`}
      {...props}
    />
  );
}
