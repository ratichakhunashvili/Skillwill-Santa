import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { JOIN_CODE_ALPHABET, JOIN_CODE_LENGTH, type EventPreview } from "@/contracts";
import { firstParam, withNext } from "@/lib/next-path";
import { getCurrentUser } from "@/server/auth/session";
import { isEventMember } from "@/server/auth/invite";
import { getEventPreview } from "@/server/events/service";
import { JoinInvite } from "@/components/auth/join-invite";
import { GoogleButton } from "@/components/auth/google-button";
import { joinErrorMessage } from "@/components/auth/messages";
import { pageShell, primaryButton, secondaryButton } from "@/components/auth/styles";
import { FactRows } from "@/components/events/event-facts";
import { eventPhase, StatusBadge } from "@/components/events/status";
import { Card } from "@/components/ui/card";
import { Parcel } from "@/components/ui/logo";
import { TicketRule } from "@/components/ui/motifs";
import { ka } from "@/i18n/ka";
import { formatGel, formatTbilisiDate, formatTbilisiDateTime, nowMs } from "@/lib/format";

export const metadata: Metadata = {
  title: "მოწვევა · Skillwill Santa",
  robots: { index: false },
};

type Params = Promise<{ code: string }>;
type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function InvitePage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return (
    <Suspense fallback={<div className={pageShell} />}>
      <InviteContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function normalizeCode(raw: string): string | null {
  const code = decodeURIComponent(raw).replace(/\s+/g, "").toUpperCase();
  if (code.length !== JOIN_CODE_LENGTH) return null;
  for (const ch of code) if (!JOIN_CODE_ALPHABET.includes(ch)) return null;
  return code;
}

async function InviteContent({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  // Live seat count and cutoff: always render at request time.
  await connection();
  const [{ code: rawCode }, query] = await Promise.all([params, searchParams]);
  let code: string | null;
  try {
    code = normalizeCode(rawCode);
  } catch {
    code = null;
  }
  const preview = code ? await getEventPreview(code) : null;
  if (!code || !preview) return <Shell><NotFound /></Shell>;

  const user = await getCurrentUser();
  const auto = firstParam(query.auto) === "1";
  // The invite returns here after sign-up/sign-in and joins automatically.
  const invitePath = `/j/${code}?auto=1`;

  if (user && (await isEventMember(user.id, preview.id))) redirect(`/events/${preview.id}`);

  const blocked = blockReason(preview);

  return (
    <Shell>
      <PreviewCard preview={preview} />
      {blocked ? (
        <Card tone={blocked.full ? "gold" : "snow"} role="status" className="text-center">
          <p className="text-base font-bold">{blocked.message}</p>
        </Card>
      ) : user ? (
        <JoinInvite code={code} auto={auto} />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-center text-base text-muted">ღონისძიებას რომ შეუერთდე, შედი ანგარიშში ან დარეგისტრირდი.</p>
          <Link href={withNext("/sign-up", invitePath)} className={primaryButton}>
            რეგისტრაცია და შეერთება
          </Link>
          <Link href={withNext("/sign-in", invitePath)} className={secondaryButton}>
            უკვე მაქვს ანგარიში
          </Link>
          <GoogleButton next={invitePath} />
        </div>
      )}
    </Shell>
  );
}

function blockReason(p: EventPreview): { message: string; full: boolean } | null {
  if (p.status !== "open") return { message: joinErrorMessage("event_closed"), full: false };
  if (new Date(p.drawAt).getTime() <= Date.now()) return { message: joinErrorMessage("deadline_passed"), full: false };
  if (p.memberCount >= p.capacity) return { message: joinErrorMessage("event_full"), full: true };
  return null;
}

// The root layout already renders the page's single <main>.
function Shell({ children }: { children: ReactNode }) {
  return <div className={pageShell}>{children}</div>;
}

function NotFound() {
  return (
    <Card className="flex flex-col items-center gap-3 text-center">
      <Parcel size={56} />
      <h1 className="text-name font-bold">მოწვევა ვერ მოიძებნა</h1>
      <p className="text-base text-muted">ბმული ან კოდი არასწორია. გადაამოწმე და სცადე ხელახლა.</p>
      <Link href="/join" className={`${secondaryButton} mt-1`}>
        შეიყვანე კოდი ხელით
      </Link>
    </Card>
  );
}

/** The invite as a draw ticket: event facts only, nothing secret. */
function PreviewCard({ preview }: { preview: EventPreview }) {
  const phase = eventPhase(preview.status, preview.drawAt, nowMs());
  return (
    <Card ticket>
      <div className="flex items-center gap-3">
        <Parcel size={48} />
        <div className="min-w-0">
          <p className="text-meta text-muted">{ka.events.invitedBy}</p>
          <h1 className="break-words text-name font-bold">{preview.name}</h1>
        </div>
      </div>

      <TicketRule />

      <StatusBadge phase={phase} />
      <FactRows
        className="mt-4"
        rows={[
          { label: ka.events.drawTime, value: formatTbilisiDateTime(preview.drawAt) },
          { label: ka.events.members, value: `${preview.memberCount} / ${preview.capacity}` },
          { label: ka.events.budget, value: formatGel(preview.budgetGel) },
          { label: ka.events.exchangeDate, value: formatTbilisiDate(preview.exchangeDate) },
        ]}
      />
    </Card>
  );
}
