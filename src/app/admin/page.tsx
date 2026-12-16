import { notFound } from "next/navigation";
import { AdminList } from "@/components/santa/admin-list";
import { EventForm } from "@/components/santa/event-form";
import { InviteCard } from "@/components/santa/invite-card";
import { NewRound } from "@/components/santa/new-round";
import { ParticipantCount } from "@/components/santa/participant-count";
import { PageHeading } from "@/components/ui/page-heading";
import { ka } from "@/i18n/ka";
import { formatTbilisi } from "@/lib/format";
import { requireAdmin } from "@/server/auth/session";
import { getEventInfo } from "@/server/santa/event";
import { getAdminOverview } from "@/server/santa/participants";

export default async function AdminPage() {
  const admin = await requireAdmin();
  const overview = await getAdminOverview(admin.id);
  if (!overview) notFound();
  const info = await getEventInfo();

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeading title={ka.admin.title} />
      <div className="mb-4 flex flex-col gap-4">
        <ParticipantCount count={overview.count} />
        {overview.drawnAt ? null : <InviteCard />}
      </div>
      <AdminList
        adminId={admin.id}
        count={overview.count}
        drawnAtText={overview.drawnAt ? formatTbilisi(overview.drawnAt) : null}
        participants={overview.participants}
      />
      <div className="mt-8 flex flex-col gap-4">
        <EventForm info={info} />
        <NewRound count={overview.count} />
      </div>
    </div>
  );
}
