"use client";

import { useState, useTransition } from "react";
import { loadMoreMembersAction } from "@/app/actions/events";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import type { PersonRef } from "@/contracts";
import { errorMessage, ka } from "@/i18n/ka";
import { RemoveMemberButton } from "./event-actions";

/**
 * Members appear only as a generated name plus an icon. Never real names, never who is assigned to whom.
 * Only the first page arrives with the event page; "show more" loads the rest 50 at a time, so a 2,500-member
 * event stays a small page. (The parent gives this component a key that includes the member count, so a removal
 * or a join starts the list afresh.)
 */
export function MemberList({
  members,
  total,
  currentUserId,
  eventId,
  canRemove,
}: {
  /** The first page, alphabetical. */
  members: PersonRef[];
  /** Everyone in the event. */
  total: number;
  currentUserId: string;
  eventId: string;
  /** Admins on an open event: shows the remove button next to every member except themselves. */
  canRemove: boolean;
}) {
  const [more, setMore] = useState<PersonRef[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const shown = [...members, ...more];
  const remaining = Math.max(0, total - shown.length);

  function showMore() {
    setError(null);
    startTransition(async () => {
      const res = await loadMoreMembersAction(eventId, shown.length);
      if (!res.ok) {
        setError(errorMessage(res.error));
        return;
      }
      const seen = new Set(shown.map((m) => m.userId));
      setMore((prev) => [...prev, ...res.data.members.filter((m) => !seen.has(m.userId))]);
    });
  }

  return (
    <div>
      <ul className="divide-y-2 divide-plum/15">
        {shown.map((m) => {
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
      {remaining > 0 ? (
        <div className="mt-3 space-y-2">
          <Button variant="secondary" size="sm" data-testid="members-show-more" onClick={showMore} disabled={pending}>
            {pending ? ka.common.loading : ka.event.showMoreMembers(remaining)}
          </Button>
          {error ? <FormError>{error}</FormError> : null}
        </div>
      ) : null}
    </div>
  );
}
