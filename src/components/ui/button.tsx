import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "sm";

const base =
  "inline-flex items-center justify-center gap-2 rounded-lg font-semibold leading-none transition-colors select-none " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white " +
  "disabled:cursor-not-allowed disabled:opacity-50";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-brand-hover active:bg-brand-hover",
  secondary: "border border-line bg-surface-2 text-white hover:border-muted/60",
  ghost: "text-muted hover:bg-surface-2 hover:text-white",
  danger: "border border-brand/60 bg-transparent text-brand hover:bg-brand/10",
};

const sizes: Record<Size, string> = {
  md: "min-h-12 px-5 py-3 text-base",
  sm: "min-h-10 px-3.5 py-2 text-sm",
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
