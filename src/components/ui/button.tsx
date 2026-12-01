import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "sm";

const base =
  "inline-flex items-center justify-center gap-2 rounded-lg text-base font-bold leading-6 transition-colors select-none text-center " +
  "disabled:cursor-not-allowed disabled:opacity-60";

const variants: Record<Variant, string> = {
  // Action berry with Snow lettering (7.12:1).
  primary: "bg-berry text-snow hover:bg-berry-hover active:bg-berry-hover",
  secondary: "border-2 border-plum bg-snow text-plum hover:bg-gold",
  ghost: "text-plum underline-offset-4 hover:bg-plum/10 hover:underline",
  danger: "border-2 border-berry bg-snow text-berry hover:bg-blush",
};

// 44 px is the minimum tap target.
const sizes: Record<Size, string> = {
  md: "min-h-12 px-5 py-3",
  sm: "min-h-11 px-4 py-2",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", full = false, extra = "") {
  return `${base} ${variants[variant]} ${sizes[size]} ${full ? "w-full" : ""} ${extra}`.trim();
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  full?: boolean;
};

export function Button({ variant = "primary", size = "md", full, className = "", type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses(variant, size, full, className)} {...props} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & {
  variant?: Variant;
  size?: Size;
  full?: boolean;
};

export function ButtonLink({ variant = "primary", size = "md", full, className = "", ...props }: ButtonLinkProps) {
  return <Link className={buttonClasses(variant, size, full, className)} {...props} />;
}
