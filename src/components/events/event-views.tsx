import { DrawNowButton, LeaveEventButton } from "@/components/events/event-actions";
import { InviteBox } from "@/components/events/invite-box";
import { MemberList } from "@/components/events/member-list";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Parcel } from "@/components/ui/logo";
import { TicketRule } from "@/components/ui/motifs";
import { WishlistPanel, WishlistView } from "@/components/wishlist/wishlist-view";
import { MIN_PARTICIPANTS, type EventDetail, type MyAssignment } from "@/contracts";
import { ka } from "@/i18n/ka";
import { formatGel, formatTbilisiDate, formatTbilisiDateTime } from "@/lib/format";
import { FactRows } from "./event-facts";
import { eventPhase, StatusBadge } from "./status";

/* ------------------------------------------------------------------ drawn */

/**
 * After the draw: the same event card, now with the giver's private result under the perforated rule.
 * The recipient is shown immediately on every visit; the parcel tilt (180 ms) honours reduced motion in CSS.
 */
export function DrawnView({
  event,
  assignment,
  currentUserId,
}: {
  event: EventDetail;
  assignment: MyAssignment | null;
  currentUserId: string;
}) {
  return (
    <div className="space-y-6">
      <Card ticket tone="blush">
        <div className="flex items-center gap-3">
          <Parcel size={40} className="parcel-tilt" />
          <h1 className="min-w-0 break-words text-xl font-bold leading-7">{event.name}</h1>
        </div>

        <TicketRule />

        <StatusBadge phase="drawn" />

        {assignment ? (
          <div className="mt-4">
            <p className="text-meta font-bold">{ka.event.giftFor}</p>
            <p data-testid="recipient-name" className="break-words text-name font-bold">
              {assignment.receiver.displayName}
            </p>
            <FactRows
              className="mt-3"
              rows={[
                { label: ka.events.budget, value: formatGel(event.budgetGel) },
                { label: ka.events.exchangeDate, value: formatTbilisiDate(event.exchangeDate) },
              ]}
            />
          </div>
        ) : (
          <p className="mt-4 text-base">{ka.event.noAssignment}</p>
        )}
      </Card>

      {assignment ? (
        <WishlistPanel id="recipient-wishlist" title={ka.event.recipientWishlist(assignment.receiver.displayName)}>
          <WishlistView items={assignment.wishlist} emptyText={ka.event.emptyWishlist} />
        </WishlistPanel>
      ) : null}

      <section aria-labelledby="event-info" className="space-y-1">
        <h2 id="event-info" className="sr-only">
          {event.name}
        </h2>
        {event.drawnAt ? <p className="text-meta text-muted">{ka.event.drawnAt(formatTbilisiDateTime(event.drawnAt))}</p> : null}
        <p className="text-meta text-muted">{ka.event.drawnNote}</p>
      </section>

      <Card>
        <h2 className="mb-1 text-xl font-bold leading-7">
          {ka.event.drawnMembersTitle} <span className="text-muted">({event.members.length})</span>
        </h2>
        <MemberList
          members={event.members}
          hostId={event.hostId}
          currentUserId={currentUserId}
          eventId={event.id}
          viewerIsHost={event.isHost}
          canRemove={false}
        />
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------- cancelled */

export function CancelledView({ event }: { event: EventDetail }) {
  return (
    <Card ticket>
      <div className="flex items-center gap-3">
        <Parcel size={40} />
        <h1 className="min-w-0 break-words text-xl font-bold leading-7">{event.name}</h1>
      </div>
      <TicketRule />
      <StatusBadge phase="cancelled_too_few" />
      <h2 className="mt-4 text-xl font-bold leading-7">{ka.event.cancelledTitle}</h2>
      <p className="mt-1.5 text-base text-muted">{ka.event.cancelledText(MIN_PARTICIPANTS)}</p>
      <div className="mt-5">
        <ButtonLink href="/events/new">{ka.event.newEventAgain}</ButtonLink>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------- open */

export function OpenView({ event, currentUserId, now }: { event: EventDetail; currentUserId: string; now: number }) {
  const phase = eventPhase(event.status, event.drawAt, now);
  return (
    <div className="space-y-6">
      <Card ticket>
        <div className="flex items-center gap-3">
          <Parcel size={48} />
          <h1 className="min-w-0 break-words text-name font-bold">{event.name}</h1>
        </div>

        <TicketRule />

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge phase={phase} />
          {event.isHost ? <span className="text-meta font-bold text-muted">{ka.events.hostBadge}</span> : null}
        </div>
        <FactRows
          className="mt-4"
          rows={[
            { label: ka.event.drawsAt, value: formatTbilisiDateTime(event.drawAt) },
            { label: ka.event.seatsTaken, value: `${event.memberCount} / ${event.capacity}` },
            { label: ka.events.budget, value: formatGel(event.budgetGel) },
            { label: ka.events.exchangeDate, value: formatTbilisiDate(event.exchangeDate) },
          ]}
        />
        <p className="mt-4 text-meta text-muted">{phase === "processing" ? ka.event.processingText : ka.event.openText}</p>
      </Card>

      <Card>
        <h2 className="mb-4 text-xl font-bold leading-7">{ka.event.inviteTitle}</h2>
        <InviteBox eventId={event.id} joinCode={event.joinCode} />
      </Card>

      <Card>
        <h2 className="mb-1 text-xl font-bold leading-7">
          {ka.event.membersTitle} <span className="text-muted">({event.members.length})</span>
        </h2>
        <MemberList
          members={event.members}
          hostId={event.hostId}
          currentUserId={currentUserId}
          eventId={event.id}
          viewerIsHost={event.isHost}
          canRemove={event.isHost}
        />
      </Card>

      {event.isHost ? (
        <Card>
          <h2 className="mb-4 text-xl font-bold leading-7">{ka.event.hostTools}</h2>
          <div className="space-y-4">
            <DrawNowButton eventId={event.id} memberCount={event.memberCount} />
            <ButtonLink href={`/events/${event.id}/edit`} variant="secondary" full>
              {ka.event.editEvent}
            </ButtonLink>
          </div>
        </Card>
      ) : (
        <LeaveEventButton eventId={event.id} />
      )}
    </div>
  );
}

