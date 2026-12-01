import type { HTMLAttributes } from "react";

type CardProps = HTMLAttributes<HTMLDivElement> & {
  /** snow: default white card. blush: recipient and wishlist panels. gold: highlight note. */
  tone?: "snow" | "blush" | "gold";
  /** Draw-ticket card: clips the perforation notches and exposes the padding variable the rule uses. */
  ticket?: boolean;
  /** Default true: standard padding. Pass false to set your own padding classes. */
  pad?: boolean;
};

const tones = {
  snow: "bg-snow",
  blush: "bg-blush",
  gold: "bg-gold",
} as const;

export function Card({ tone = "snow", ticket = false, pad = true, className = "", ...props }: CardProps) {
  return (
    <div
      className={`min-w-0 rounded-2xl border-2 border-plum text-plum ${tones[tone]} ${ticket ? "ticket" : pad ? "p-4 sm:p-5" : ""} ${className}`}
      {...props}
    />
  );
}
