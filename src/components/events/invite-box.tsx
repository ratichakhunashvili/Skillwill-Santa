"use client";

import { Download } from "lucide-react";
import { useSyncExternalStore } from "react";
import { buttonClasses } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { ka } from "@/i18n/ka";

const subscribe = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";

/**
 * Invite for an open event: QR code (members-only route, with the parcel in the centre), the 6-character code
 * and the share link, each with a copy button. Only rendered while the event is open.
 */
export function InviteBox({ eventId, joinCode }: { eventId: string; joinCode: string }) {
  const origin = useSyncExternalStore(subscribe, getOrigin, getServerOrigin);
  const link = `${origin}/j/${joinCode}`;
  const qrSrc = `/events/${eventId}/qr`;

  return (
    <div className="space-y-5">
      <figure className="flex flex-col items-center gap-3">
        {/* White Snow card with clear space around the code so phone cameras can read it. */}
        <div className="rounded-2xl border-2 border-plum bg-snow p-5">
          {/* eslint-disable-next-line @next/next/no-img-element -- the route returns an SVG, next/image adds nothing */}
          <img
            src={qrSrc}
            alt={ka.event.qrAlt}
            width={224}
            height={224}
            className="block size-[224px] max-w-full"
          />
        </div>
        <figcaption className="max-w-xs text-center text-base">{ka.event.qrCaption}</figcaption>
        <a
          href={`${qrSrc}?download=1`}
          download={`skillwill-santa-${joinCode}.svg`}
          className={buttonClasses("secondary", "sm")}
        >
          <Download size={18} aria-hidden="true" />
          {ka.event.qrDownload}
        </a>
      </figure>

      <div>
        <p className="mb-1.5 text-base font-bold">{ka.event.joinCode}</p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span
            dir="ltr"
            className="rounded-lg border-2 border-plum bg-paper px-4 py-2 font-mono text-2xl font-bold tracking-[0.25em]"
          >
            {joinCode}
          </span>
          <CopyButton value={joinCode} label={`${ka.event.joinCode}: ${ka.common.copy}`} />
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-base font-bold">{ka.event.joinLink}</p>
        <div className="flex items-center justify-between gap-3">
          <span
            dir="ltr"
            className="min-w-0 flex-1 truncate rounded-lg border-2 border-plum bg-paper px-3 py-2.5 text-meta text-muted"
          >
            {origin ? link : `/j/${joinCode}`}
          </span>
          <CopyButton value={link} label={`${ka.event.joinLink}: ${ka.common.copy}`} />
        </div>
      </div>
    </div>
  );
}
