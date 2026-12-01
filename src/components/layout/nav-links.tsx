"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gift, ListChecks, UserRound, Users } from "lucide-react";
import { ka } from "@/i18n/ka";

const items = [
  { href: "/events", label: ka.nav.events, Icon: Gift },
  { href: "/wishlist", label: ka.nav.wishlist, Icon: ListChecks },
  { href: "/people", label: ka.nav.people, Icon: Users },
  { href: "/profile", label: ka.nav.profile, Icon: UserRound },
] as const;

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Desktop top navigation. */
export function TopNav() {
  const pathname = usePathname();
  return (
    <nav aria-label={ka.nav.main} className="hidden items-center gap-1 md:flex">
      {items.map(({ href, label }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
              active ? "bg-surface-2 text-white" : "text-muted hover:text-white"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Phone bottom tab bar (hidden from md up). */
export function BottomTabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label={ka.nav.main}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ink/95 backdrop-blur md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto grid max-w-xl grid-cols-4">
        {items.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold leading-tight ${
                  active ? "text-white" : "text-muted"
                }`}
              >
                {active ? <span aria-hidden="true" className="absolute top-0 h-0.5 w-8 bg-brand" /> : null}
                <Icon size={22} strokeWidth={active ? 2.5 : 2} className={active ? "text-brand" : ""} aria-hidden="true" />
                <span className="max-w-full truncate">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** "Sign in" shortcut for signed-out visitors; hidden on the auth pages themselves. */
export function SignedOutLinks() {
  const pathname = usePathname();
  if (pathname.startsWith("/sign-in") || pathname.startsWith("/sign-up")) return null;
  return (
    <div className="flex items-center gap-2">
      <Link
        href="/sign-in"
        className="rounded-lg border border-line px-3.5 py-2 text-sm font-semibold text-white hover:border-muted/60 sm:border-transparent sm:text-muted sm:hover:text-white"
      >
        {ka.nav.signIn}
      </Link>
      <Link
        href="/sign-up"
        className="hidden rounded-lg bg-brand px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-hover sm:inline-flex"
      >
        {ka.nav.signUp}
      </Link>
    </div>
  );
}
