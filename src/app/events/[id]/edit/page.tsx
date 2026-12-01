import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getEventForViewer } from "@/server/events/service";
import { EventForm } from "@/components/events/event-form";
import { requireAdmin } from "@/server/auth/session";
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
  const user = await requireAdmin(`/events/${id}/edit`);
  const event = await getEventForViewer(user.id, id);
  // Only admins edit settings (requireAdminViewer already turned everyone else away).
  if (!event) notFound();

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
              pickupNote: event.pickupNote,
            }}
          />
        </Card>
      )}
    </div>
  );
}
