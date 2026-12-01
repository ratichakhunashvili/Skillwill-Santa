"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { approveGiftAction, retryGiftEmailAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import type { EmailStatus, GiftStatus } from "@/contracts";
import { errorMessage, ka } from "@/i18n/ka";

/**
 * Admin controls for one giver: approve a gift the Santa marked ready, and retry a failed notification email.
 * An approval whose email failed is still saved (error "email_failed"), so the page is refreshed either way.
 */
export function GiftRowActions({
  eventId,
  giverId,
  status,
  emailStatus,
}: {
  eventId: string;
  giverId: string;
  status: GiftStatus;
  emailStatus: EmailStatus;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function approve() {
    setError(null);
    startTransition(async () => {
      const res = await approveGiftAction(eventId, giverId);
      if (!res.ok) setError(errorMessage(res.error));
      router.refresh();
    });
  }

  function retry() {
    setError(null);
    startTransition(async () => {
      const res = await retryGiftEmailAction(eventId, giverId);
      if (!res.ok) setError(errorMessage(res.error));
      router.refresh();
    });
  }

  const showApprove = status === "ready";
  const showRetry = emailStatus === "failed" || emailStatus === "skipped_no_provider" || emailStatus === "queued";
  if (!showApprove && !showRetry && !error) return null;

  return (
    <div className="flex flex-col items-stretch gap-2">
      {showApprove ? (
        <Button size="sm" data-testid={`admin-approve-${giverId}`} onClick={approve} disabled={pending}>
          {pending ? ka.admin.approving : ka.admin.approve}
        </Button>
      ) : null}
      {showRetry ? (
        <Button variant="secondary" size="sm" data-testid={`admin-retry-${giverId}`} onClick={retry} disabled={pending}>
          {ka.admin.retry}
        </Button>
      ) : null}
      {error ? <FormError>{error}</FormError> : null}
    </div>
  );
}
