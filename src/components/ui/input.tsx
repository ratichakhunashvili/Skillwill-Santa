import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

const control =
  "block w-full min-w-0 rounded-lg border-2 bg-snow px-3.5 text-base text-plum placeholder:text-muted " +
  "disabled:opacity-60";

type Invalid = { invalid?: boolean };

export function Input({ invalid, className = "", ...props }: InputHTMLAttributes<HTMLInputElement> & Invalid) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={`${control} min-h-12 py-2.5 ${invalid ? "border-berry" : "border-plum"} ${className}`}
      {...props}
    />
  );
}

export function Textarea({ invalid, className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & Invalid) {
  return (
    <textarea
      aria-invalid={invalid || undefined}
      className={`${control} min-h-24 resize-y py-2.5 ${invalid ? "border-berry" : "border-plum"} ${className}`}
      {...props}
    />
  );
}
