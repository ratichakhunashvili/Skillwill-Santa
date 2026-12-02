"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { approveAllReadyAction, sendWaitingEmailsAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormError } from "@/components/ui/field";
import { errorMessage, ka } from "@/i18n/ka";

/**
 * Bulk controls for one big event: approve every ready gift at once (after a confirmation), and send the
 * emails that are still waiting or failed. Emails are delivered in the background, a few per second.
 */
export function BulkActions({ eventId, ready, emailsUnsent }: { eventId: string; ready: number; emailsUnsent: number }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function approveAll() {
    setError(null);
    startTransition(async () => {
      const res = await approveAllReadyAction(eventId);
      setConfirming(false);
      if (!res.ok) {
        setError(errorMessage(res.error));
        return;
      }
      setMessage(res.data.approved > 0 ? ka.admin.approveAllDone(res.data.approved) : ka.admin.approveAllNothing);
      router.refresh();
    });
  }

  function sendWaiting() {
    setError(null);
    startTransition(async () => {
      const res = await sendWaitingEmailsAction(eventId);
      if (!res.ok) {
        setError(errorMessage(res.error));
        return;
      }
      setMessage(ka.admin.sendWaitingStarted);
      router.refresh();
    });
  }

  if (ready === 0 && emailsUnsent === 0 && !message && !error) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {ready > 0 ? (
          <Button data-testid="admin-approve-all" onClick={() => setConfirming(true)} disabled={pending}>
            {ka.admin.approveAll(ready)}
          </Button>
        ) : null}
        {emailsUnsent > 0 ? (
          <Button variant="secondary" data-testid="admin-send-waiting" onClick={sendWaiting} disabled={pending}>
            {ka.admin.sendWaiting(emailsUnsent)}
          </Button>
        ) : null}
      </div>
      {ready > 0 || emailsUnsent > 0 ? <p className="text-meta text-muted">{ka.admin.bulkHint}</p> : null}
      {message ? (
        <p role="status" data-testid="admin-bulk-message" className="text-base font-bold">
          {message}
        </p>
      ) : null}
      {error ? <FormError>{error}</FormError> : null}
      <ConfirmDialog
        open={confirming}
        title={ka.admin.approveAllTitle}
        text={ka.admin.approveAllText(ready)}
        confirmLabel={ka.admin.approveAllRun}
        pending={pending}
        onConfirm={approveAll}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
