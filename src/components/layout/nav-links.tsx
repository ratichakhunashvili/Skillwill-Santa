"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gift, ListChecks, ShieldCheck, UserRound } from "lucide-react";
import { ka } from "@/i18n/ka";

const baseItems = [
  { href: "/events", label: ka.nav.events, Icon: Gift },
  { href: "/wishlist", label: ka.nav.wishlist, Icon: ListChecks },
  { href: "/profile", label: ka.nav.profile, Icon: UserRound },
] as const;

const adminItem = { href: "/admin", label: ka.nav.admin, Icon: ShieldCheck } as const;

/** The admin entry is only offered to admins; everyone else gets three destinations. */
function navItems(isAdmin: boolean) {
  return isAdmin ? [...baseItems, adminItem] : [...baseItems];
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Desktop top navigation. */
export function TopNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const items = navItems(isAdmin);
  return (
    <nav aria-label={ka.nav.main} className="hidden items-center gap-1 md:flex">
      {items.map(({ href, label }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-lg px-3.5 text-base font-bold transition-colors ${
              active ? "bg-gold text-plum" : "text-plum hover:bg-plum/10"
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
export function BottomTabBar({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const items = navItems(isAdmin);
  return (
    <nav
      aria-label={ka.nav.main}
      className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-plum bg-snow md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto grid max-w-xl" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-16 flex-col items-center justify-center gap-1 px-0.5 text-[12px] leading-4 text-plum ${
                  active ? "bg-gold font-bold" : "font-semibold"
                }`}
              >
                <Icon size={22} strokeWidth={active ? 2.5 : 2} aria-hidden="true" />
                <span className="max-w-full truncate">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Sign-in shortcut for signed-out visitors; hidden on the auth pages themselves. */
export function SignedOutLinks() {
  const pathname = usePathname();
  if (pathname.startsWith("/sign-in") || pathname.startsWith("/sign-up")) return null;
  return (
    <div className="flex items-center gap-2">
      <Link
        href="/sign-in"
        className="inline-flex min-h-11 items-center rounded-lg border-2 border-plum bg-snow px-3 text-base font-bold text-plum hover:bg-gold"
      >
        {ka.nav.signIn}
      </Link>
      <Link
        href="/sign-up"
        className="hidden min-h-11 items-center rounded-lg bg-berry px-4 text-base font-bold text-snow hover:bg-berry-hover sm:inline-flex"
      >
        {ka.nav.signUp}
      </Link>
    </div>
  );
}
