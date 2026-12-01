import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { PersonRef } from "@/contracts";
import { ka } from "@/i18n/ka";
import { RemoveMemberButton } from "./event-actions";

/** Member names only. Never shows who is assigned to whom. */
export function MemberList({
  members,
  hostName,
  currentUserId,
  eventId,
  viewerIsHost,
  canRemove,
}: {
  members: PersonRef[];
  hostName: string;
  currentUserId: string;
  eventId: string;
  viewerIsHost: boolean;
  /** Host viewing an open event: shows the remove button next to everyone but the host. */
  canRemove: boolean;
}) {
  // EventDetail carries no host id. When the viewer is the host, the host is the viewer; otherwise the host is
  // recognised by name, and only when that name is unambiguous among the members.
  const sameNameAsHost = members.filter((m) => m.displayName === hostName).length;
  return (
    <ul className="divide-y divide-line">
      {members.map((m) => {
        const isMe = m.userId === currentUserId;
        const isHost = viewerIsHost ? isMe : sameNameAsHost === 1 && m.displayName === hostName;
        return (
          <li key={m.userId} className="flex min-w-0 items-center gap-3 py-2.5">
            <Avatar name={m.displayName} image={m.image} size={36} />
            <Link href={`/people/${m.userId}`} className="min-w-0 flex-1 break-words font-semibold hover:underline">
              {m.displayName}
            </Link>
            <span className="flex shrink-0 items-center gap-1.5">
              {isHost ? <Badge tone="brand">{ka.event.hostLabel}</Badge> : null}
              {isMe ? <Badge>{ka.event.youLabel}</Badge> : null}
              {canRemove && viewerIsHost && !isMe ? (
                <RemoveMemberButton eventId={eventId} memberId={m.userId} memberName={m.displayName} />
              ) : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
