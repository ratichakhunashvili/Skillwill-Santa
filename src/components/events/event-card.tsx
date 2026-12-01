import { CalendarDays, ChevronRight, Gift, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { EventSummary } from "@/contracts";
import { ka } from "@/i18n/ka";
import { formatGel, formatTbilisiDate } from "@/lib/format";

export function StatusBadge({ status }: { status: EventSummary["status"] }) {
  const tone = status === "drawn" ? "ok" : status === "open" ? "brand" : "neutral";
  return <Badge tone={tone}>{ka.status[status]}</Badge>;
}

/** One event in the /events list. Shows only the signed-in user's own recipient. */
export function EventCard({ event }: { event: EventSummary }) {
  return (
    <Link
      href={`/events/${event.id}`}
      className="group block min-w-0 rounded-xl border border-line bg-surface p-4 transition-colors hover:border-brand/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 break-words text-lg font-bold leading-snug">{event.name}</h2>
        <ChevronRight aria-hidden="true" size={20} className="mt-1 shrink-0 text-muted group-hover:text-brand" />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <StatusBadge status={event.status} />
        {event.isHost ? <Badge>{ka.events.hostBadge}</Badge> : null}
      </div>

      {event.status === "drawn" && event.recipient ? (
        <p className="mt-3 flex min-w-0 items-center gap-2 rounded-lg bg-brand/15 px-3 py-2.5 font-semibold">
          <Gift aria-hidden="true" size={18} className="shrink-0 text-brand" />
          <span className="min-w-0 break-words">
            {ka.events.youBuyFor}: {event.recipient.displayName}
          </span>
        </p>
      ) : null}

      <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">{ka.events.budget}</dt>
          <Wallet aria-hidden="true" size={16} />
          <dd className="font-semibold text-white">{formatGel(event.budgetGel)}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">{ka.events.exchangeDate}</dt>
          <CalendarDays aria-hidden="true" size={16} />
          <dd className="font-semibold text-white">{formatTbilisiDate(event.exchangeDate)}</dd>
        </div>
        {event.status === "open" ? (
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">{ka.events.seats}</dt>
            <Users aria-hidden="true" size={16} />
            <dd className="font-semibold text-white">
              {event.memberCount} / {event.capacity}
            </dd>
          </div>
        ) : null}
      </dl>
    </Link>
  );
}
