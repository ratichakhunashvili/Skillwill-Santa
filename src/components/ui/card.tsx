import type { HTMLAttributes } from "react";

type CardProps = HTMLAttributes<HTMLDivElement> & {
  /** "highlight" gets a red top edge; used for the recipient card. */
  tone?: "default" | "highlight";
};

export function Card({ tone = "default", className = "", ...props }: CardProps) {
  const toneClass = tone === "highlight" ? "border-brand/50 border-t-4 border-t-brand" : "border-line";
  return <div className={`relative min-w-0 rounded-xl border bg-surface p-4 sm:p-5 ${toneClass} ${className}`} {...props} />;
}
