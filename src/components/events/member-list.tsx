import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { PersonRef } from "@/contracts";
import { ka } from "@/i18n/ka";
import { RemoveMemberButton } from "./event-actions";

/** Member names only. Never shows who is assigned to whom. */
export function MemberList({
  members,
  hostId,
  currentUserId,
  eventId,
  viewerIsHost,
  canRemove,
}: {
  members: PersonRef[];
  hostId: string;
  currentUserId: string;
  eventId: string;
  viewerIsHost: boolean;
  /** Host viewing an open event: shows the remove button next to everyone but the host. */
  canRemove: boolean;
}) {
  return (
    <ul className="divide-y-2 divide-plum/15">
      {members.map((m) => {
        const isMe = m.userId === currentUserId;
        const isHost = m.userId === hostId;
        return (
          <li key={m.userId} className="flex min-w-0 items-center gap-3 py-2.5">
            <Avatar name={m.displayName} image={m.image} size={40} />
            {/* Name on its own line, badges underneath: long names wrap instead of running under the badges. */}
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <Link
                href={`/people/${m.userId}`}
                className="min-w-0 font-bold [overflow-wrap:anywhere] hover:underline"
              >
                {m.displayName}
              </Link>
              {isHost || isMe ? (
                <span className="flex flex-wrap items-center gap-1.5">
                  {isHost ? <Badge tone="gold">{ka.event.hostLabel}</Badge> : null}
                  {isMe ? <Badge>{ka.event.youLabel}</Badge> : null}
                </span>
              ) : null}
            </div>
            {canRemove && viewerIsHost && !isMe ? (
              <span className="shrink-0">
                <RemoveMemberButton eventId={eventId} memberId={m.userId} memberName={m.displayName} />
              </span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
