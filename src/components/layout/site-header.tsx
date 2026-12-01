import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/ui/avatar";
import { LogoInline } from "@/components/ui/logo";
import { CheckerStrip } from "@/components/ui/motifs";
import { ka } from "@/i18n/ka";
import { BottomTabBar, SignedOutLinks, TopNav } from "./nav-links";
import { getViewer } from "./viewer";

/** Right-hand side of the header; depends on the session, so it streams inside <Suspense>. */
async function HeaderSession() {
  const user = await getViewer();
  if (!user) return <SignedOutLinks />;
  return (
    <div className="flex items-center gap-2">
      <TopNav isAdmin={user.isAdmin} />
      <Link href="/profile" aria-label={ka.nav.profile} className="shrink-0 rounded-xl">
        <Avatar avatar={user.avatar} size={40} />
      </Link>
    </div>
  );
}

async function SessionBottomNav() {
  const user = await getViewer();
  return user ? <BottomTabBar isAdmin={user.isAdmin} /> : null;
}

export function SiteHeader() {
  return (
    <>
      <a
        href="#main"
        className="sr-only rounded-lg bg-plum px-4 py-3 font-bold text-snow focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
      >
        {ka.nav.skipToContent}
      </a>
      <CheckerStrip />
      <header className="sticky top-0 z-20 border-b-2 border-plum bg-paper">
        <div className="mx-auto flex min-h-[4.5rem] w-full max-w-4xl items-center justify-between gap-2 px-4">
          {/* The logo is a link, so it carries an accessible name. 160 px is the minimum width of the inline lockup. */}
          <Link href="/events" aria-label={ka.nav.logoLabel} className="-ml-2.5 shrink-0 rounded-lg">
            <LogoInline width={160} decorative />
          </Link>
          <Suspense fallback={null}>
            <HeaderSession />
          </Suspense>
        </div>
      </header>
    </>
  );
}

export function SiteBottomNav() {
  return (
    <Suspense fallback={null}>
      <SessionBottomNav />
    </Suspense>
  );
}
