import type { HTMLAttributes } from "react";

type Tone = "neutral" | "brand" | "ok";

const tones: Record<Tone, string> = {
  neutral: "border-line bg-surface-2 text-muted",
  brand: "border-brand/50 bg-brand/15 text-white",
  ok: "border-ok/40 bg-ok/10 text-ok",
};

export function Badge({ tone = "neutral", className = "", ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${tones[tone]} ${className}`}
      {...props}
    />
  );
}
