import { Ban, Check, Clock, Hourglass } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { EventStatus } from "@/contracts";
import { ka } from "@/i18n/ka";

/** Event phase shown to people. "processing" = the draw time has passed but the status is still open. */
export type EventPhase = EventStatus | "processing";

export function eventPhase(status: EventStatus, drawAtIso: string, nowMs: number): EventPhase {
  if (status === "open" && new Date(drawAtIso).getTime() <= nowMs) return "processing";
  return status;
}

/** Colour plus a written label for every state: gold waiting, gold processing, white drawn, outline cancelled. */
export function StatusBadge({ phase }: { phase: EventPhase }) {
  switch (phase) {
    case "open":
      return (
        <Badge tone="gold" icon={<Clock size={16} />}>
          {ka.status.open}
        </Badge>
      );
    case "processing":
      return (
        <Badge tone="gold" icon={<Hourglass size={16} />}>
          {ka.status.processing}
        </Badge>
      );
    case "drawn":
      return (
        <Badge tone="snow" icon={<Check size={16} strokeWidth={3} />}>
          {ka.status.drawn}
        </Badge>
      );
    case "cancelled_too_few":
      return (
        <Badge tone="outline" icon={<Ban size={16} />}>
          {ka.status.cancelled_too_few}
        </Badge>
      );
  }
}

