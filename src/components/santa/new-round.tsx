"use client";

import { useState, useTransition } from "react";
import { startNewRoundAction } from "@/app/actions/santa";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormError } from "@/components/ui/field";
import type { SantaError } from "@/contracts";
import { ka } from "@/i18n/ka";

/** Clears the whole event for the next one. It cannot be undone, so it always asks first. */
export function NewRound({ count }: { count: number }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<SantaError | null>(null);
  const [pending, start] = useTransition();

  function confirm() {
    start(async () => {
      const res = await startNewRoundAction();
      if (!res.ok) setError(res.error);
      setAsking(false);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? <FormError>{ka.errors[error]}</FormError> : null}
      <Button
        variant="danger"
        full
        onClick={() => {
          setError(null);
          setAsking(true);
        }}
      >
        {ka.admin.newRound}
      </Button>
      <ConfirmDialog
        open={asking}
        title={ka.admin.newRoundTitle}
        text={ka.admin.newRoundText(count)}
        confirmLabel={ka.admin.newRoundConfirm}
        danger
        pending={pending}
        onCancel={() => setAsking(false)}
        onConfirm={confirm}
      />
    </div>
  );
}
