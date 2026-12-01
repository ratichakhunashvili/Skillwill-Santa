"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { markGiftReadyAction } from "@/app/actions/gifts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import type { GiftStatus } from "@/contracts";
import { errorMessage, ka } from "@/i18n/ka";

/**
 * The Santa's side of the gift flow: "the gift is ready and handed to the organiser", with an undo until the
 * organiser approves it. The status is always written out; colour is never the only signal.
 */
export function GiftReadyPanel({ eventId, status: initial }: { eventId: string; status: GiftStatus }) {
  const router = useRouter();
  const [status, setStatus] = useState<GiftStatus>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function set(ready: boolean) {
    setError(null);
    startTransition(async () => {
      const res = await markGiftReadyAction(eventId, ready);
      if (!res.ok) {
        setError(errorMessage(res.error));
        // An approved gift cannot be undone: show the real state.
        if (res.error === "gift_already_approved") setStatus("approved");
        router.refresh();
        return;
      }
      setStatus(res.data.giftStatus);
      router.refresh();
    });
  }

  return (
    <section aria-label={ka.event.gift.sectionTitle} className="space-y-3">
      {status === "not_ready" ? (
        <>
          <Button full data-testid="gift-ready-button" onClick={() => set(true)} disabled={pending}>
            {ka.event.gift.readyButton}
          </Button>
          <p className="text-meta text-muted">{ka.event.gift.explainer}</p>
        </>
      ) : null}

      {status === "ready" ? (
        <>
          <div data-testid="gift-status-ready" className="space-y-2">
            <Badge tone="gold">{ka.admin.giftStatus.ready}</Badge>
            <p className="text-base">{ka.event.gift.waiting}</p>
          </div>
          <Button variant="secondary" size="sm" data-testid="gift-undo-button" onClick={() => set(false)} disabled={pending}>
            {ka.event.gift.undo}
          </Button>
        </>
      ) : null}

      {status === "approved" ? (
        <div data-testid="gift-status-approved" className="space-y-2">
          <Badge tone="snow" icon={<Check size={16} strokeWidth={3} />}>
            {ka.admin.giftStatus.approved}
          </Badge>
          <p className="text-base">{ka.event.gift.approved}</p>
        </div>
      ) : null}

      {error ? <FormError>{error}</FormError> : null}
    </section>
  );
}
