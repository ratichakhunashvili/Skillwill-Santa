import { PartyPopper } from "lucide-react";
import { DrawNowButton, LeaveEventButton } from "@/components/events/event-actions";
import { InviteBox } from "@/components/events/invite-box";
import { MemberList } from "@/components/events/member-list";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Parcel } from "@/components/ui/logo";
import { TicketRule } from "@/components/ui/motifs";
import { WishlistPanel, WishlistView } from "@/components/wishlist/wishlist-view";
import { MIN_PARTICIPANTS, type EventDetail, type IncomingGift, type MyAssignment } from "@/contracts";
import { ka } from "@/i18n/ka";
import { formatGel, formatTbilisiDate, formatTbilisiDateTime } from "@/lib/format";
import { FactRows, type FactRow } from "./event-facts";
import { GiftReadyPanel } from "./gift-actions";
import { PickupNoteEditor } from "./pickup-note-editor";
import { eventPhase, StatusBadge } from "./status";

/** Pickup note row, shown to members once the organiser has filled it in. */
function pickupRows(event: EventDetail): FactRow[] {
  return event.pickupNote ? [{ label: ka.events.pickupNote, value: event.pickupNote, wide: true }] : [];
}

/** Celebratory banner for the recipient. Rendered only when the gift is approved, and never names the Santa. */
function IncomingGiftBanner({ event, incoming }: { event: EventDetail; incoming: IncomingGift }) {
  if (!incoming.approved) return null;
  return (
    <Card tone="gold" data-testid="incoming-gift-banner" role="status">
      <div className="flex items-start gap-3">
        <PartyPopper size={32} aria-hidden="true" className="mt-0.5 shrink-0" />
        <div className="min-w-0">
          <h2 className="text-name font-bold">{ka.event.incoming.title}</h2>
          <p className="mt-1 text-base">{ka.event.incoming.text}</p>
          <p className="mt-2 break-words text-base font-bold">
            {event.pickupNote ? ka.event.incoming.pickup(event.pickupNote) : ka.event.incoming.noPickup}
          </p>
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ drawn */

/**
 * After the draw: the same event card, now with the giver's private result under the perforated rule.
 * The recipient is shown immediately on every visit as a generated name plus icon; the parcel tilt (180 ms)
 * honours reduced motion in CSS. Admins who did not join see the event without a recipient card.
 */
export function DrawnView({
  event,
  assignment,
  incoming,
  currentUserId,
  isAdmin,
}: {
  event: EventDetail;
  assignment: MyAssignment | null;
  incoming: IncomingGift | null;
  currentUserId: string;
  isAdmin: boolean;
}) {
  return (
    <div className="space-y-6">
      {incoming ? <IncomingGiftBanner event={event} incoming={incoming} /> : null}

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
            <div className="mt-1 flex min-w-0 items-center gap-3">
              <Avatar avatar={assignment.receiver.avatar} size={56} />
              <p data-testid="recipient-name" className="min-w-0 break-words text-name font-bold">
                {assignment.receiver.alias}
              </p>
            </div>
            <FactRows
              className="mt-3"
              rows={[
                { label: ka.events.budget, value: formatGel(event.budgetGel) },
                { label: ka.events.exchangeDate, value: formatTbilisiDate(event.exchangeDate) },
                ...pickupRows(event),
              ]}
            />
            <div className="mt-4 border-t-2 border-plum/20 pt-4">
              <GiftReadyPanel eventId={event.id} status={assignment.giftStatus} />
            </div>
          </div>
        ) : event.isMember ? (
          <p className="mt-4 text-base">{ka.event.noAssignment}</p>
        ) : (
          <div className="mt-4 space-y-3">
            <p className="text-base">{ka.event.adminNotMember}</p>
            <FactRows
              rows={[
                { label: ka.events.budget, value: formatGel(event.budgetGel) },
                { label: ka.events.exchangeDate, value: formatTbilisiDate(event.exchangeDate) },
                ...pickupRows(event),
              ]}
            />
            {isAdmin ? (
              <>
                <PickupNoteEditor eventId={event.id} initialNote={event.pickupNote} />
                <ButtonLink href="/admin" variant="secondary" size="sm">
                  {ka.event.adminLink}
                </ButtonLink>
              </>
            ) : null}
          </div>
        )}
      </Card>

      {assignment ? (
        <WishlistPanel id="recipient-wishlist" title={ka.event.recipientWishlist(assignment.receiver.alias)}>
          <WishlistView items={assignment.wishlist} emptyText={ka.event.emptyWishlist} />
        </WishlistPanel>
      ) : null}

      <section aria-labelledby="event-info" className="space-y-1">
        <h2 id="event-info" className="sr-only">
          {event.name}
        </h2>
        {event.drawnAt ? <p className="text-meta text-muted">{ka.event.drawnAt(formatTbilisiDateTime(event.drawnAt))}</p> : null}
        {assignment ? <p className="text-meta text-muted">{ka.event.drawnNote}</p> : null}
      </section>

      <Card>
        <h2 className="mb-1 text-xl font-bold leading-7">
          {ka.event.drawnMembersTitle} <span className="text-muted">({event.memberCount})</span>
        </h2>
        <MemberList
          key={`${event.id}-${event.memberCount}`}
          members={event.members}
          total={event.memberCount}
          currentUserId={currentUserId}
          eventId={event.id}
          canRemove={false}
        />
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------- cancelled */

export function CancelledView({ event, isAdmin }: { event: EventDetail; isAdmin: boolean }) {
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
      {isAdmin ? (
        <div className="mt-5">
          <ButtonLink href="/events/new">{ka.event.newEventAgain}</ButtonLink>
        </div>
      ) : null}
    </Card>
  );
}

/* ------------------------------------------------------------------- open */

export function OpenView({
  event,
  currentUserId,
  now,
  isAdmin,
}: {
  event: EventDetail;
  currentUserId: string;
  now: number;
  isAdmin: boolean;
}) {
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
            ...pickupRows(event),
          ]}
        />
        {!event.isMember ? <p className="mt-4 text-meta text-muted">{ka.events.notJoinedNote}</p> : null}
        <p className="mt-4 text-meta text-muted">{phase === "processing" ? ka.event.processingText : ka.event.openText}</p>
      </Card>

      <Card>
        <h2 className="mb-4 text-xl font-bold leading-7">{ka.event.inviteTitle}</h2>
        <InviteBox eventId={event.id} joinCode={event.joinCode} />
      </Card>

      <Card>
        <h2 className="mb-1 text-xl font-bold leading-7">
          {ka.event.membersTitle} <span className="text-muted">({event.memberCount})</span>
        </h2>
        <MemberList
          key={`${event.id}-${event.memberCount}`}
          members={event.members}
          total={event.memberCount}
          currentUserId={currentUserId}
          eventId={event.id}
          canRemove={isAdmin}
        />
      </Card>

      {isAdmin ? (
        <Card>
          <h2 className="mb-4 text-xl font-bold leading-7">{ka.event.hostTools}</h2>
          <div className="space-y-4">
            <DrawNowButton eventId={event.id} memberCount={event.memberCount} />
            <ButtonLink href={`/events/${event.id}/edit`} variant="secondary" full>
              {ka.event.editEvent}
            </ButtonLink>
          </div>
        </Card>
      ) : null}

      {event.isMember && !event.isHost ? <LeaveEventButton eventId={event.id} /> : null}
    </div>
  );
}
