import { Card } from "@/components/ui/card";
import { TicketRule } from "@/components/ui/motifs";
import type { Person } from "@/contracts";
import { ka } from "@/i18n/ka";
import { WishText } from "./wish-text";

/** The one thing everyone comes for: who to buy a gift for, and what they would like. */
export function RecipientCard({ person }: { person: Person }) {
  return (
    <Card tone="blush" ticket>
      <div className="p-4 sm:p-5">
        <p className="text-base font-bold">{ka.drawn.youBuyFor}</p>
        <p className="mt-1 break-words text-[2rem] font-bold leading-10">
          {person.firstName} {person.lastName}
        </p>
        {person.groupName ? <p className="mt-1 text-base">{person.groupName}</p> : null}
      </div>
      <TicketRule />
      <div className="p-4 sm:p-5">
        <p className="mb-2 text-base font-bold">{ka.drawn.theirWish}</p>
        {person.wish ? <WishText text={person.wish} /> : <p className="text-base text-muted">{ka.drawn.noWish}</p>}
      </div>
    </Card>
  );
}
