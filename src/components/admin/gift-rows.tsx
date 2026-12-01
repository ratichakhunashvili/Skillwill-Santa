import { Check, Clock, Hourglass } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { AdminGiftRow, AdminPersonRef, GiftStatus } from "@/contracts";
import { ka } from "@/i18n/ka";
import { formatTbilisiDateTime } from "@/lib/format";
import { GiftRowActions } from "./gift-row-actions";

/** Gift state with a written label (colour is never the only signal). */
export function GiftStatusBadge({ status }: { status: GiftStatus }) {
  switch (status) {
    case "approved":
      return (
        <Badge tone="snow" icon={<Check size={16} strokeWidth={3} />}>
          {ka.admin.giftStatus.approved}
        </Badge>
      );
    case "ready":
      return (
        <Badge tone="gold" icon={<Hourglass size={16} />}>
          {ka.admin.giftStatus.ready}
        </Badge>
      );
    default:
      return (
        <Badge tone="outline" icon={<Clock size={16} />}>
          {ka.admin.giftStatus.not_ready}
        </Badge>
      );
  }
}

/** Admin-only view of a person: real name first, generated name and icon beside it. */
function PersonCell({ label, person }: { label: string; person: AdminPersonRef }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-meta font-bold text-muted md:hidden">{label}</p>
      <div className="flex min-w-0 items-center gap-3">
        <Avatar avatar={person.avatar} size={40} />
        <div className="min-w-0">
          <p className="break-words font-bold">{person.realName}</p>
          <p className="break-words text-meta text-muted">{person.alias}</p>
          <p className="text-meta text-muted [overflow-wrap:anywhere]">{person.email || ka.admin.noEmail}</p>
        </div>
      </div>
    </div>
  );
}

const GRID = "md:grid md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,1fr)] md:items-start md:gap-4";

/**
 * Giver to recipient rows of one drawn event. One list, one DOM: stacked cards on phones, a table-like grid from
 * the md breakpoint up (so every control exists once).
 */
export function GiftRows({ rows }: { rows: AdminGiftRow[] }) {
  if (rows.length === 0) return <p className="text-base text-muted">{ka.admin.noRows}</p>;
  return (
    <div>
      <div aria-hidden="true" className={`hidden border-b-2 border-plum pb-2 text-meta font-bold text-muted ${GRID}`}>
        <span>{ka.admin.giver}</span>
        <span>{ka.admin.recipient}</span>
        <span>{ka.admin.status}</span>
        <span>{ka.admin.email}</span>
      </div>
      <ul className="space-y-3 md:space-y-0">
        {rows.map((row) => (
          <li
            key={`${row.eventId}-${row.giver.userId}`}
            data-testid={`admin-row-${row.giver.userId}`}
            className={`min-w-0 space-y-3 rounded-xl border-2 border-plum bg-snow p-3 md:space-y-0 md:rounded-none md:border-0 md:border-b-2 md:border-plum/15 md:bg-transparent md:px-0 md:py-3 ${GRID}`}
          >
            <PersonCell label={ka.admin.giver} person={row.giver} />
            <PersonCell label={ka.admin.recipient} person={row.recipient} />
            <div className="min-w-0 space-y-1.5">
              <p className="mb-1 text-meta font-bold text-muted md:hidden">{ka.admin.status}</p>
              <GiftStatusBadge status={row.status} />
              {row.readyAt ? (
                <p className="text-meta text-muted">
                  {ka.admin.readyAt}: {formatTbilisiDateTime(row.readyAt)}
                </p>
              ) : null}
              {row.approvedAt ? (
                <p className="text-meta text-muted">
                  {ka.admin.approvedAt}: {formatTbilisiDateTime(row.approvedAt)}
                </p>
              ) : null}
            </div>
            <div className="min-w-0 space-y-2">
              <p className="mb-1 text-meta font-bold text-muted md:hidden">{ka.admin.email}</p>
              {row.status === "approved" || row.emailStatus !== "none" ? (
                <>
                  <p
                    data-testid={`admin-email-${row.giver.userId}`}
                    className={`text-meta ${row.emailStatus === "failed" ? "font-bold text-berry" : "text-muted"}`}
                  >
                    {ka.admin.emailStatus[row.emailStatus]}
                  </p>
                  {row.emailStatus === "failed" && row.emailError ? (
                    <p className="text-meta text-muted [overflow-wrap:anywhere]">
                      {ka.admin.emailErrorLabel}: {row.emailError}
                    </p>
                  ) : null}
                </>
              ) : (
                <p className="text-meta text-muted">–</p>
              )}
              <GiftRowActions
                eventId={row.eventId}
                giverId={row.giver.userId}
                status={row.status}
                emailStatus={row.emailStatus}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
