import { Plus } from "lucide-react";
import type { AdminEventStats } from "@/contracts";
import { Suspense } from "react";
import { requireAdmin } from "@/server/auth/session";
import { getAdminEventStats } from "@/server/draw/assignment";
import { listMyEvents } from "@/server/events/service";
import { eventPhase, StatusBadge } from "@/components/events/status";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeading } from "@/components/ui/page-heading";
import { ka } from "@/i18n/ka";
import { formatGel, formatTbilisiDate, formatTbilisiShortDateTime, nowMs } from "@/lib/format";

function GiftStats({ stats }: { stats: AdminEventStats | undefined }) {
  if (!stats) return <p className="text-base text-muted">{ka.admin.noRows}</p>;
  const items: [string, number][] = [
    [ka.admin.statTotal, stats.total],
    [ka.admin.statReady, stats.ready],
    [ka.admin.statApproved, stats.approved],
    [ka.admin.statNotReady, stats.notReady],
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-meta text-muted">{label}</dt>
          <dd className="text-xl font-bold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <AdminContent />
    </Suspense>
  );
}

async function AdminContent() {
  // Non-admins get notFound() from requireAdmin. The pairing (real names, giver to recipient) is shown here only.
  const admin = await requireAdmin("/admin");
  // The overview shows counts only; the Santas of an event are listed, a page at a time, on /admin/events/{id}.
  const [events, stats] = await Promise.all([listMyEvents(admin.id, { isAdmin: true }), getAdminEventStats(admin.id)]);
  const now = nowMs();

  return (
    <div>
      <PageHeading
        title={ka.admin.title}
        sub={ka.admin.sub}
        actions={
          <ButtonLink href="/events/new" size="sm">
            <Plus size={18} aria-hidden="true" />
            {ka.events.newEvent}
          </ButtonLink>
        }
      />
      <p className="mb-6 text-meta text-muted">{ka.admin.privateNote}</p>

      {events.length === 0 ? (
        <EmptyState title={ka.admin.noEvents} />
      ) : (
        <ul className="space-y-6">
          {events.map((event) => {
            const phase = eventPhase(event.status, event.drawAt, now);
            return (
              <li key={event.id}>
                <Card data-testid={`admin-event-${event.id}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="break-words text-xl font-bold leading-7">{event.name}</h2>
                      <p className="mt-1 text-meta text-muted">
                        {ka.events.drawTime}: {formatTbilisiShortDateTime(event.drawAt)} · {ka.events.members}: {event.memberCount} /{" "}
                        {event.capacity} · {ka.events.budget}: {formatGel(event.budgetGel)} · {ka.events.exchangeDate}:{" "}
                        {formatTbilisiDate(event.exchangeDate)}
                      </p>
                    </div>
                    <StatusBadge phase={phase} />
                  </div>

                  <div className="mt-4">
                    {event.status === "drawn" ? (
                      <GiftStats stats={stats.get(event.id)} />
                    ) : event.status === "cancelled_too_few" ? (
                      <p className="text-base text-muted">{ka.admin.cancelledNote}</p>
                    ) : (
                      <p className="text-base text-muted">{ka.admin.notDrawnYet}</p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {event.status === "drawn" ? (
                      <ButtonLink href={`/admin/events/${event.id}`} size="sm" data-testid={`admin-open-${event.id}`}>
                        {ka.admin.openGivers}
                      </ButtonLink>
                    ) : null}
                    <ButtonLink href={`/events/${event.id}`} variant="secondary" size="sm">
                      {ka.admin.openEvent}
                    </ButtonLink>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
