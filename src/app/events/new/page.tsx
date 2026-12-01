import { Suspense } from "react";
import { EventForm } from "@/components/events/event-form";
import { requireAdmin } from "@/server/auth/session";
import { Card } from "@/components/ui/card";
import { PageHeading } from "@/components/ui/page-heading";
import { ka } from "@/i18n/ka";

export default function NewEventPage() {
  return (
    <Suspense fallback={null}>
      <NewEventContent />
    </Suspense>
  );
}

async function NewEventContent() {
  // Only admins create events; everyone else gets a 404.
  await requireAdmin("/events/new");
  return (
    <div className="mx-auto max-w-xl">
      <PageHeading title={ka.eventForm.createTitle} />
      <Card>
        <EventForm mode="create" />
      </Card>
    </div>
  );
}
