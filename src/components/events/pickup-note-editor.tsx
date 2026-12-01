"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updatePickupNoteAction } from "@/app/actions/events";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { errorMessage, georgianFieldError, ka } from "@/i18n/ka";

/** Admin-only: set or change where approved gifts are collected, also after the draw. */
export function PickupNoteEditor({ eventId, initialNote }: { eventId: string; initialNote: string | null }) {
  const router = useRouter();
  const [note, setNote] = useState(initialNote ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>(undefined);
  const [pending, startTransition] = useTransition();

  function save(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(undefined);
    startTransition(async () => {
      const res = await updatePickupNoteAction(eventId, note);
      if (res.ok) {
        setMessage(ka.profile.saved);
        router.refresh();
      } else {
        setError(georgianFieldError(res.fieldErrors?.pickupNote) ?? errorMessage(res.error));
      }
    });
  }

  return (
    <form onSubmit={save} noValidate className="space-y-3" data-testid="pickup-note-editor">
      <Field id="pickup-note-edit" label={ka.eventForm.pickupNote} hint={ka.eventForm.pickupNoteHint} error={error}>
        <Input
          id="pickup-note-edit"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={300}
          placeholder={ka.eventForm.pickupNotePlaceholder}
          invalid={Boolean(error)}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? ka.common.saving : ka.common.save}
        </Button>
        {message ? (
          <p role="status" className="text-meta text-muted">
            {message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
