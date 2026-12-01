"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { drawNowAction, leaveEventAction, removeMemberAction } from "@/app/actions/events";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormError } from "@/components/ui/field";
import { drawOutcomeMessage, errorMessage, ka } from "@/i18n/ka";

function Message({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <div className="mt-3">
      <FormError>{text}</FormError>
    </div>
  );
}

/** Host-only: run the draw right now (after a confirmation). The outcome message never names anyone. */
export function DrawNowButton({ eventId, memberCount }: { eventId: string; memberCount: number }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run() {
    startTransition(async () => {
      const res = await drawNowAction(eventId);
      setConfirming(false);
      if (!res.ok) {
        setMessage(errorMessage(res.error));
        return;
      }
      setMessage(res.data.outcome === "drawn" ? null : drawOutcomeMessage(res.data));
      router.refresh();
    });
  }

  return (
    <div>
      <Button full onClick={() => setConfirming(true)} disabled={pending}>
        {ka.event.drawNow}
      </Button>
      <p className="mt-1.5 text-meta text-muted">{ka.event.drawNowHint}</p>
      <Message text={message} />
      <ConfirmDialog
        open={confirming}
        title={ka.event.drawNowConfirmTitle}
        text={ka.event.drawNowConfirmText(memberCount)}
        confirmLabel={ka.event.drawNowRun}
        pending={pending}
        onConfirm={run}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}

/** Non-host member leaves while the event is still open. */
export function LeaveEventButton({ eventId }: { eventId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run() {
    startTransition(async () => {
      const res = await leaveEventAction(eventId);
      setConfirming(false);
      if (!res.ok) {
        setMessage(errorMessage(res.error));
        return;
      }
      router.replace("/events");
      router.refresh();
    });
  }

  return (
    <div>
      <Button variant="danger" full onClick={() => setConfirming(true)} disabled={pending}>
        {ka.event.leave}
      </Button>
      <Message text={message} />
      <ConfirmDialog
        open={confirming}
        danger
        title={ka.event.leave}
        text={ka.event.leaveConfirm}
        confirmLabel={ka.event.leave}
        pending={pending}
        onConfirm={run}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}

/** Host-only: remove one member (never the host) while the event is open. */
export function RemoveMemberButton({ eventId, memberId, memberName }: { eventId: string; memberId: string; memberName: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run() {
    startTransition(async () => {
      const res = await removeMemberAction(eventId, memberId);
      setConfirming(false);
      if (!res.ok) {
        setMessage(errorMessage(res.error));
        return;
      }
      router.refresh();
    });
  }

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setConfirming(true)} disabled={pending} aria-label={`${ka.event.removeMember}: ${memberName}`}>
        {ka.event.removeMember}
      </Button>
      {message ? <span role="alert" className="text-meta font-bold text-berry">{message}</span> : null}
      <ConfirmDialog
        open={confirming}
        danger
        title={ka.event.removeMemberConfirm(memberName)}
        text={ka.event.removeMemberText}
        confirmLabel={ka.event.removeMember}
        pending={pending}
        onConfirm={run}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
