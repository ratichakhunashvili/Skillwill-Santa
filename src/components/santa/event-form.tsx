"use client";

import { useState, useTransition, type FormEvent } from "react";
import { saveEventInfoAction } from "@/app/actions/santa";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { EVENT_FIELD_MAX, type EventInfo, type SantaError } from "@/contracts";
import { ka } from "@/i18n/ka";

const fields = [
  ["budget", ka.info.budget],
  ["drawDay", ka.info.exchangeDate],
  ["handOver", ka.info.handOver],
] as const;

/** The admin edits the lines every participant sees. */
export function EventForm({ info }: { info: EventInfo }) {
  const [error, setError] = useState<SantaError | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    setError(null);
    setSaved(false);
    start(async () => {
      const res = await saveEventInfoAction(values);
      if (res.ok) setSaved(true);
      else setError(res.error);
    });
  }

  return (
    <Card>
      <form onSubmit={onSubmit} onChange={() => setSaved(false)} className="flex flex-col gap-3">
        <h2 className="text-xl font-bold leading-7">{ka.admin.eventTitle}</h2>
        {fields.map(([name, label]) => (
          <Field key={name} id={name} label={label}>
            <Input id={name} name={name} maxLength={EVENT_FIELD_MAX} defaultValue={info[name]} />
          </Field>
        ))}
        <p className="text-meta text-muted">{ka.admin.eventHint}</p>
        {error ? <FormError>{ka.errors[error]}</FormError> : null}
        {saved ? (
          <p role="status" className="text-base font-bold">
            {ka.common.saved}
          </p>
        ) : null}
        <Button type="submit" variant="secondary" full disabled={pending}>
          {ka.common.save}
        </Button>
      </form>
    </Card>
  );
}
