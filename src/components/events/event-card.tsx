import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Parcel } from "@/components/ui/logo";
import { TicketRule } from "@/components/ui/motifs";
import type { EventSummary } from "@/contracts";
import { ka } from "@/i18n/ka";
import { formatGel, formatTbilisiDate, formatTbilisiShortDateTime } from "@/lib/format";
import { FactRows } from "./event-facts";
import { eventPhase, StatusBadge } from "./status";

/**
 * One event in the /events list, drawn as a draw ticket: shared event facts above the perforated rule,
 * the giver's own private result below it. Shows only the signed-in user's own recipient.
 */
export function EventCard({ event, now }: { event: EventSummary; now: number }) {
  const phase = eventPhase(event.status, event.drawAt, now);
  const drawn = event.status === "drawn" && event.recipient;

  return (
    <Link
      href={`/events/${event.id}`}
      className="block min-w-0 rounded-2xl transition-transform hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <Card ticket tone={drawn ? "blush" : "snow"}>
        <div className="flex items-center gap-3">
          <Parcel size={40} />
          <h2 className="min-w-0 break-words text-xl font-bold leading-7">{event.name}</h2>
        </div>

        <TicketRule />

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge phase={phase} />
          {event.isHost ? <span className="text-meta font-bold text-muted">{ka.events.hostBadge}</span> : null}
        </div>

        {drawn && event.recipient ? (
          <div className="mt-4">
            <p className="text-meta font-bold">{ka.events.recipientLabel}</p>
            <div className="mt-1 flex min-w-0 items-center gap-3">
              <Avatar avatar={event.recipient.avatar} size={48} />
              <p className="min-w-0 break-words text-name font-bold">{event.recipient.alias}</p>
            </div>
            <FactRows
              className="mt-3"
              rows={[
                { label: ka.events.budget, value: formatGel(event.budgetGel) },
                { label: ka.events.exchangeDate, value: formatTbilisiDate(event.exchangeDate) },
              ]}
            />
            <span className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-berry px-5 py-2 font-bold text-snow">
              {ka.events.viewWishlist} <span aria-hidden="true">&nbsp;↗</span>
            </span>
          </div>
        ) : (
          <FactRows
            className="mt-4"
            rows={[
              { label: ka.events.drawTime, value: formatTbilisiShortDateTime(event.drawAt) },
              { label: ka.events.members, value: `${event.memberCount} / ${event.capacity}` },
              { label: ka.events.budget, value: formatGel(event.budgetGel) },
              { label: ka.events.exchangeDate, value: formatTbilisiDate(event.exchangeDate) },
            ]}
          />
        )}
      </Card>
    </Link>
  );
}
