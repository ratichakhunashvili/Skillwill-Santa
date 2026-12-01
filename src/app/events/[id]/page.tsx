import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getMyAssignment } from "@/server/draw/assignment";
import { getEventForMember } from "@/server/events/service";
import { DrawnView, CancelledView, OpenView } from "@/components/events/event-views";
import { requireViewer } from "@/components/layout/viewer";
import { ka } from "@/i18n/ka";
import { isUuid } from "@/lib/format";

function BackLink() {
  return (
    <Link href="/events" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-white">
      <ArrowLeft size={16} aria-hidden="true" />
      {ka.event.backToEvents}
    </Link>
  );
}

export default function EventPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<EventSkeleton />}>
      <EventContent params={params} />
    </Suspense>
  );
}

function EventSkeleton() {
  return (
    <div role="status" className="animate-pulse space-y-4">
      <span className="sr-only">{ka.common.loading}</span>
      <div className="h-5 w-32 rounded bg-surface" />
      <div className="h-52 rounded-xl bg-surface" />
      <div className="h-24 rounded-xl bg-surface" />
    </div>
  );
}

async function EventContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const user = await requireViewer(`/events/${id}`);
  // getEventForMember runs the lazy draw for a due event, so it must come before reading the assignment.
  const event = await getEventForMember(user.id, id);
  if (!event) notFound();

  // The ONLY assignment read: the signed-in user's own recipient. Hosts get nothing extra.
  const assignment = event.status === "drawn" ? await getMyAssignment(user.id, id) : null;

  return (
    <div>
      <BackLink />
      {event.status === "drawn" ? (
        <DrawnView event={event} assignment={assignment} currentUserId={user.id} />
      ) : event.status === "cancelled_too_few" ? (
        <CancelledView event={event} />
      ) : (
        <OpenView event={event} currentUserId={user.id} />
      )}
    </div>
  );
}
