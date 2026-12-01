import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getEventForMember } from "@/server/events/service";
import { EventForm } from "@/components/events/event-form";
import { requireViewer } from "@/components/layout/viewer";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeading } from "@/components/ui/page-heading";
import { ka } from "@/i18n/ka";
import { isUuid, toTbilisiInputValue } from "@/lib/format";

export default function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <EditEventContent params={params} />
    </Suspense>
  );
}

async function EditEventContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const user = await requireViewer(`/events/${id}/edit`);
  const event = await getEventForMember(user.id, id);
  // Only the host edits settings; everyone else gets the same 404 as a non-member.
  if (!event || !event.isHost) notFound();

  return (
    <div className="mx-auto max-w-xl">
      <PageHeading title={ka.eventForm.editTitle} />
      {event.status !== "open" ? (
        <Card>
          <p className="text-muted">{ka.eventForm.editOnlyOpen}</p>
          <div className="mt-4">
            <ButtonLink href={`/events/${id}`} variant="secondary">
              {ka.common.back}
            </ButtonLink>
          </div>
        </Card>
      ) : (
        <Card>
          <EventForm
            mode="edit"
            eventId={id}
            initial={{
              name: event.name,
              budgetGel: Number(event.budgetGel),
              capacity: event.capacity,
              exchangeDate: event.exchangeDate.slice(0, 10),
              drawAtLocal: toTbilisiInputValue(event.drawAt),
            }}
          />
        </Card>
      )}
    </div>
  );
}
