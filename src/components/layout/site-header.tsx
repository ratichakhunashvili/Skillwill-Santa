import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/ui/avatar";
import { ka } from "@/i18n/ka";
import { BottomTabBar, SignedOutLinks, TopNav } from "./nav-links";
import { getViewer } from "./viewer";

/** Right-hand side of the header; depends on the session, so it streams inside <Suspense>. */
async function HeaderSession() {
  const user = await getViewer();
  if (!user) return <SignedOutLinks />;
  return (
    <div className="flex items-center gap-2">
      <TopNav />
      <Link href="/profile" aria-label={ka.nav.profile} className="shrink-0 rounded-full">
        <Avatar name={user.name} image={user.image} size={36} />
      </Link>
    </div>
  );
}

async function SessionBottomNav() {
  const user = await getViewer();
  return user ? <BottomTabBar /> : null;
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-ink/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between gap-3 px-4">
        <Link href="/events" aria-label={ka.nav.logoLabel} className="flex shrink-0 items-center">
          <Image
            src="/brand/main-logo.png"
            alt="Skillwill College"
            width={3860}
            height={851}
            sizes="(min-width: 768px) 150px, 120px"
            priority
            className="h-8 w-auto"
          />
        </Link>
        <Suspense fallback={null}>
          <HeaderSession />
        </Suspense>
      </div>
    </header>
  );
}

export function SiteBottomNav() {
  return (
    <Suspense fallback={null}>
      <SessionBottomNav />
    </Suspense>
  );
}
