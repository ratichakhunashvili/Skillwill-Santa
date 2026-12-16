import { Card } from "@/components/ui/card";
import { ka } from "@/i18n/ka";

/** How many have joined, large enough to read at a glance. */
export function ParticipantCount({ count }: { count: number }) {
  return (
    <Card className="text-center">
      <p>
        <span className="block text-5xl font-bold tabular-nums">{count}</span>
        <span className="text-base text-muted">{ka.participants}</span>
      </p>
    </Card>
  );
}
