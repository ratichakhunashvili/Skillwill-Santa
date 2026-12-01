import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { JOIN_CODE_ALPHABET, JOIN_CODE_LENGTH, type EventPreview } from "@/contracts";
import { firstParam, withNext } from "@/lib/next-path";
import { getCurrentUser } from "@/server/auth/session";
import { isEventMember } from "@/server/auth/invite";
import { getEventPreview } from "@/server/events/service";
import { JoinInvite } from "@/components/auth/join-invite";
import { GoogleButton } from "@/components/auth/google-button";
import { calendarDate, gel, tbilisiDateTime } from "@/components/auth/invite-format";
import { joinErrorMessage } from "@/components/auth/messages";
import { cardClass, pageShell, primaryButton, secondaryButton } from "@/components/auth/styles";

export const metadata: Metadata = {
  title: "მოწვევა · Skillwill საიდუმლო სანტა",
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
        <p role="status" className="rounded-lg border border-line bg-surface-2 px-3 py-3 text-center text-sm">
          {blocked}
        </p>
      ) : user ? (
        <JoinInvite code={code} auto={auto} />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-center text-sm text-muted">ღონისძიებაში გასაწევრიანებლად შედი ანგარიშში ან დარეგისტრირდი.</p>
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

function blockReason(p: EventPreview): string | null {
  if (p.status !== "open") return joinErrorMessage("event_closed");
  if (new Date(p.drawAt).getTime() <= Date.now()) return joinErrorMessage("deadline_passed");
  if (p.memberCount >= p.capacity) return joinErrorMessage("event_full");
  return null;
}

function Shell({ children }: { children: ReactNode }) {
  return <main className={pageShell}>{children}</main>;
}

function NotFound() {
  return (
    <div className={`${cardClass} flex flex-col gap-3 text-center`}>
      <h1 className="text-xl font-bold">მოწვევა ვერ მოიძებნა</h1>
      <p className="text-sm text-muted">ბმული ან კოდი არასწორია. გადაამოწმე და სცადე თავიდან.</p>
      <Link href="/join" className={secondaryButton}>
        შეიყვანე კოდი ხელით
      </Link>
    </div>
  );
}

function PreviewCard({ preview }: { preview: EventPreview }) {
  const seatsLeft = Math.max(preview.capacity - preview.memberCount, 0);
  return (
    <div className={`${cardClass} flex flex-col gap-4`}>
      <div>
        <p className="text-sm text-muted">გეპატიჟებიან საიდუმლო სანტაზე</p>
        <h1 className="mt-1 break-words text-2xl font-bold">{preview.name}</h1>
        <p className="mt-1 text-sm text-muted">ორგანიზატორი: {preview.hostName}</p>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <Fact label="ბიუჯეტი" value={gel(preview.budgetGel)} />
        <Fact label="საჩუქრების გაცვლა" value={calendarDate(preview.exchangeDate)} />
        <Fact label="წილისყრა" value={tbilisiDateTime(preview.drawAt)} />
        <Fact label="თავისუფალი ადგილები" value={`${seatsLeft} / ${preview.capacity}`} />
      </dl>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-surface-2 px-3 py-2">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 break-words font-semibold">{value}</dd>
    </div>
  );
}
