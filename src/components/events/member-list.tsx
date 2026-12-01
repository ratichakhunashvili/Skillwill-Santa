import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { PersonRef } from "@/contracts";
import { ka } from "@/i18n/ka";
import { RemoveMemberButton } from "./event-actions";

/** Members appear only as a generated name plus an icon. Never real names, never who is assigned to whom. */
export function MemberList({
  members,
  currentUserId,
  eventId,
  canRemove,
}: {
  members: PersonRef[];
  currentUserId: string;
  eventId: string;
  /** Admins on an open event: shows the remove button next to every member except themselves. */
  canRemove: boolean;
}) {
  return (
    <ul className="divide-y-2 divide-plum/15">
      {members.map((m) => {
        const isMe = m.userId === currentUserId;
        return (
          <li key={m.userId} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
            <Avatar avatar={m.avatar} size={40} />
            <span className="inline-flex min-h-11 min-w-0 flex-1 items-center break-words font-bold">{m.alias}</span>
            <span className="flex shrink-0 flex-wrap items-center gap-1.5">
              {isMe ? <Badge tone="gold">{ka.event.youLabel}</Badge> : null}
              {canRemove && !isMe ? <RemoveMemberButton eventId={eventId} memberId={m.userId} memberName={m.alias} /> : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
