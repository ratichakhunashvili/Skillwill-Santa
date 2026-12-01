import type { HTMLAttributes, ReactNode } from "react";

/**
 * Status pill. The text label is always present: colour is never the only signal.
 * gold = waiting / processing, snow = drawn (sits on a blush panel), outline = neutral or cancelled.
 */
type Tone = "gold" | "snow" | "outline";

const tones: Record<Tone, string> = {
  gold: "border-plum bg-gold text-plum",
  snow: "border-plum bg-snow text-plum",
  outline: "border-muted bg-transparent text-muted",
};

export function Badge({
  tone = "outline",
  icon,
  className = "",
  children,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: Tone; icon?: ReactNode }) {
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 rounded-full border-2 px-3 py-1 text-meta font-bold ${tones[tone]} ${className}`}
      {...props}
    >
      {icon ? (
        <span aria-hidden="true" className="shrink-0">
          {icon}
        </span>
      ) : null}
      <span className="min-w-0">{children}</span>
    </span>
  );
}
