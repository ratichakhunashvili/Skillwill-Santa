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
  // listMyEvents runs the lazy draw for due events and returns only the caller's own recipient.
  const events: EventSummary[] = await listMyEvents(user.id);
  const now = nowMs();

  const actions = (
    <>
      <ButtonLink href="/events/new" size="sm">
        <Plus size={18} aria-hidden="true" />
        {ka.events.newEvent}
      </ButtonLink>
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
        <EmptyState title={ka.events.emptyTitle} text={ka.events.emptyText} />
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
