import { Gift } from "lucide-react";
import { DrawNowButton, LeaveEventButton } from "@/components/events/event-actions";
import { StatusBadge } from "@/components/events/event-card";
import { Fact, factIcons } from "@/components/events/event-facts";
import { InviteBox } from "@/components/events/invite-box";
import { MemberList } from "@/components/events/member-list";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PixelDivider, PixelSnow } from "@/components/ui/pixel";
import { WishlistView } from "@/components/wishlist/wishlist-view";
import { MIN_PARTICIPANTS, type EventDetail, type MyAssignment } from "@/contracts";
import { ka } from "@/i18n/ka";
import { formatGel, formatTbilisiDate, formatTbilisiDateTime } from "@/lib/format";

/* ------------------------------------------------------------------ drawn */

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
      {assignment ? (
        <Card tone="highlight" className="overflow-hidden pt-5">
          <PixelSnow className="opacity-60" />
          <div className="relative">
            <p className="truncate text-xs font-semibold text-muted">{event.name}</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-brand">
              <Gift size={16} aria-hidden="true" />
              {ka.event.giftFor}
            </p>
            <div className="mt-2 flex min-w-0 items-center gap-3">
              <Avatar name={assignment.receiver.displayName} image={assignment.receiver.image} size={48} />
              <h1 data-testid="recipient-name" className="min-w-0 break-words text-2xl font-extrabold leading-tight sm:text-3xl">
                {assignment.receiver.displayName}
              </h1>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-2">
              <Fact icon={factIcons.budget} label={ka.events.budget}>
                {formatGel(event.budgetGel)}
              </Fact>
              <Fact icon={factIcons.exchange} label={ka.events.exchangeDate}>
                {formatTbilisiDate(event.exchangeDate)}
              </Fact>
            </dl>
          </div>
        </Card>
      ) : (
        <Card>
          <h1 className="break-words text-xl font-bold">{event.name}</h1>
          <p className="mt-2 text-muted">{ka.event.noAssignment}</p>
        </Card>
      )}

      {assignment ? (
        <section aria-labelledby="recipient-wishlist">
          <h2 id="recipient-wishlist" className="mb-3 break-words text-lg font-bold">
            {ka.event.recipientWishlist(assignment.receiver.displayName)}
          </h2>
          <WishlistView items={assignment.wishlist} emptyText={ka.event.emptyWishlist} />
          {assignment.wishlist.length === 0 ? (
            <p className="mt-2 text-center text-sm text-muted">{ka.event.emptyWishlistHint}</p>
          ) : null}
        </section>
      ) : null}

      <PixelDivider />

      <section aria-labelledby="event-info" className="space-y-3">
        <h2 id="event-info" className="break-words text-lg font-bold">
          {event.name}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={event.status} />
          {event.drawnAt ? <span className="text-sm text-muted">{ka.event.drawnAt(formatTbilisiDateTime(event.drawnAt))}</span> : null}
        </div>
        <p className="text-sm text-muted">{ka.event.drawnNote}</p>
      </section>

      <section aria-labelledby="members">
        <h2 id="members" className="mb-1 text-lg font-bold">
          {ka.event.drawnMembersTitle} <span className="text-muted">({event.members.length})</span>
        </h2>
        <MemberList
          members={event.members}
          hostName={event.hostName}
          currentUserId={currentUserId}
          eventId={event.id}
          viewerIsHost={event.isHost}
          canRemove={false}
        />
      </section>
    </div>
  );
}

/* -------------------------------------------------------------- cancelled */

export function CancelledView({ event }: { event: EventDetail }) {
  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={event.status} />
        </div>
        <h1 className="mt-2 break-words text-2xl font-extrabold">{event.name}</h1>
        <h2 className="mt-4 text-lg font-bold">{ka.event.cancelledTitle}</h2>
        <p className="mt-1.5 text-muted">{ka.event.cancelledText(MIN_PARTICIPANTS)}</p>
        <div className="mt-5">
          <ButtonLink href="/events/new">{ka.event.newEventAgain}</ButtonLink>
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------- open */

export function OpenView({ event, currentUserId }: { event: EventDetail; currentUserId: string }) {
  return (
    <div className="space-y-6">
      <Card tone="highlight" className="overflow-hidden">
        <PixelSnow className="opacity-50" />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={event.status} />
            {event.isHost ? <span className="text-sm font-semibold text-muted">{ka.events.hostBadge}</span> : null}
          </div>
          <h1 className="mt-2 break-words text-2xl font-extrabold leading-tight sm:text-3xl">{event.name}</h1>
          <dl className="mt-4 grid grid-cols-2 gap-2">
            <Fact icon={factIcons.budget} label={ka.events.budget}>
              {formatGel(event.budgetGel)}
            </Fact>
            <Fact icon={factIcons.exchange} label={ka.events.exchangeDate}>
              {formatTbilisiDate(event.exchangeDate)}
            </Fact>
            <Fact icon={factIcons.draw} label={ka.event.drawsAt}>
              {formatTbilisiDateTime(event.drawAt)}
            </Fact>
            <Fact icon={factIcons.seats} label={ka.event.seatsTaken}>
              {event.memberCount} / {event.capacity}
            </Fact>
          </dl>
          <p className="mt-3 text-sm text-muted">{ka.event.openText}</p>
        </div>
      </Card>

      <Card>
        <h2 className="mb-4 text-lg font-bold">{ka.event.inviteTitle}</h2>
        <InviteBox joinCode={event.joinCode} />
      </Card>

      <section aria-labelledby="members">
        <h2 id="members" className="mb-1 text-lg font-bold">
          {ka.event.membersTitle} <span className="text-muted">({event.members.length})</span>
        </h2>
        <MemberList
          members={event.members}
          hostName={event.hostName}
          currentUserId={currentUserId}
          eventId={event.id}
          viewerIsHost={event.isHost}
          canRemove={event.isHost}
        />
      </section>

      {event.isHost ? (
        <Card>
          <h2 className="mb-4 text-lg font-bold">{ka.event.hostTools}</h2>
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
