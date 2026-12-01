"use client";

import { useSyncExternalStore } from "react";
import { CopyButton } from "@/components/ui/copy-button";
import { ka } from "@/i18n/ka";

const subscribe = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";

/** Share link (/j/{code}) and the 6-character code, each with a copy button. */
export function InviteBox({ joinCode }: { joinCode: string }) {
  const origin = useSyncExternalStore(subscribe, getOrigin, getServerOrigin);
  const link = `${origin}/j/${joinCode}`;

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1.5 text-sm font-semibold">{ka.event.joinCode}</p>
        <div className="flex items-center justify-between gap-3">
          <span
            dir="ltr"
            className="rounded-lg border border-line bg-surface-2 px-4 py-2.5 font-mono text-2xl font-bold tracking-[0.25em]"
          >
            {joinCode}
          </span>
          <CopyButton value={joinCode} label={`${ka.event.joinCode}: ${ka.common.copy}`} />
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold">{ka.event.joinLink}</p>
        <div className="flex items-center justify-between gap-3">
          <span dir="ltr" className="min-w-0 flex-1 truncate rounded-lg border border-line bg-surface-2 px-3 py-2.5 text-sm text-muted">
            {origin ? link : `/j/${joinCode}`}
          </span>
          <CopyButton value={link} label={`${ka.event.joinLink}: ${ka.common.copy}`} />
        </div>
      </div>
    </div>
  );
}
