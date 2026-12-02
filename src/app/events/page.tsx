import { KeyRound, Plus } from "lucide-react";
import { Suspense } from "react";
import type { EventSummary } from "@/contracts";
import { listMyEvents } from "@/server/events/service";
import { EventCard } from "@/components/events/event-card";
import { requireViewer } from "@/components/layout/viewer";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeading } from "@/components/ui/page-heading";
import { ka } from "@/i18n/ka";
import { nowMs } from "@/lib/format";

export default function EventsPage() {
  return (
    <Suspense fallback={null}>
      <EventsContent />
    </Suspense>
  );
}

async function EventsContent() {
  const user = await requireViewer("/events");
  // listMyEvents runs the lazy draw for due events. Admins get every event; others get the events they joined,
  // each with only their own recipient (generated name + icon).
  const events: EventSummary[] = await listMyEvents(user.id, { isAdmin: user.isAdmin });
  const now = nowMs();

  const actions = (
    <>
      {user.isAdmin ? (
        <ButtonLink href="/events/new" size="sm">
          <Plus size={18} aria-hidden="true" />
          {ka.events.newEvent}
        </ButtonLink>
      ) : null}
      <ButtonLink href="/join" size="sm" variant="secondary">
        <KeyRound size={18} aria-hidden="true" />
        {ka.events.joinByCode}
      </ButtonLink>
    </>
  );

  return (
    <div>
      <PageHeading title={ka.events.title} actions={actions} />
      {events.length === 0 ? (
        user.isAdmin ? (
          <EmptyState
            title={ka.events.emptyAdminTitle}
            text={ka.events.emptyAdminText}
            action={<ButtonLink href="/events/new">{ka.events.newEvent}</ButtonLink>}
          />
        ) : (
          <EmptyState
            title={ka.events.emptyTitle}
            text={ka.events.emptyText}
            action={<ButtonLink href="/join">{ka.events.joinByCode}</ButtonLink>}
          />
        )
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {events.map((event) => (
            <li key={event.id} className="min-w-0">
              <EventCard event={event} now={now} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
