import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getIncomingGift, getMyAssignment } from "@/server/draw/assignment";
import { getEventForViewer } from "@/server/events/service";
import { DrawnView, CancelledView, OpenView } from "@/components/events/event-views";
import { requireViewer } from "@/components/layout/viewer";
import { ka } from "@/i18n/ka";
import { isUuid, nowMs } from "@/lib/format";

function BackLink() {
  return (
    <Link
      href="/events"
      className="mb-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-3 text-base font-bold underline-offset-4 hover:underline"
    >
      <ArrowLeft size={18} aria-hidden="true" />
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
      <div className="h-6 w-40 rounded bg-plum/10" />
      <div className="h-56 rounded-2xl border-2 border-plum/20 bg-snow" />
      <div className="h-24 rounded-2xl border-2 border-plum/20 bg-snow" />
    </div>
  );
}

async function EventContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const user = await requireViewer(`/events/${id}`);
  // getEventForViewer (member or admin) runs the lazy draw for a due event, so it comes before the assignment.
  const event = await getEventForViewer(user.id, id);
  if (!event) notFound();

  // Own private result only: the Santa's recipient (generated name + icon) and the gift coming to the viewer.
  // Admins who did not join have neither; they see the pairing on /admin instead.
  const isDrawn = event.status === "drawn" && event.isMember;
  const [assignment, incoming] = isDrawn
    ? await Promise.all([getMyAssignment(user.id, id), getIncomingGift(user.id, id)])
    : [null, null];
  const now = nowMs();

  return (
    <div>
      <BackLink />
      {event.status === "drawn" ? (
        <DrawnView event={event} assignment={assignment} incoming={incoming} currentUserId={user.id} isAdmin={user.isAdmin} />
      ) : event.status === "cancelled_too_few" ? (
        <CancelledView event={event} isAdmin={user.isAdmin} />
      ) : (
        <OpenView event={event} currentUserId={user.id} now={now} isAdmin={user.isAdmin} />
      )}
    </div>
  );
}
