"use client";

import { useState, useTransition, type FormEvent } from "react";
import { joinAction, updateNameAction } from "@/app/actions/santa";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NAME_MAX, type NameInput, type SantaError } from "@/contracts";
import { ka } from "@/i18n/ka";

/** The join form, and the same fields again for fixing a name before the draw. */
export function NameForm({ mode, initial }: { mode: "join" | "update"; initial: NameInput }) {
  const [error, setError] = useState<SantaError | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setError(null);
    setSaved(false);
    start(async () => {
      const res = await (mode === "join" ? joinAction(data) : updateNameAction(data));
      if (!res.ok) setError(res.error);
      else if (mode === "update") setSaved(true);
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field id="firstName" label={ka.name.first}>
        <Input id="firstName" name="firstName" autoComplete="given-name" required maxLength={NAME_MAX} defaultValue={initial.firstName} />
      </Field>
      <Field id="lastName" label={ka.name.last}>
        <Input id="lastName" name="lastName" autoComplete="family-name" required maxLength={NAME_MAX} defaultValue={initial.lastName} />
      </Field>
      <Field id="groupName" label={ka.name.group} hint={ka.name.groupHint} optionalLabel={ka.common.optional}>
        <Input id="groupName" name="groupName" maxLength={NAME_MAX} defaultValue={initial.groupName} />
      </Field>
      {error ? <FormError>{ka.errors[error]}</FormError> : null}
      {saved ? (
        <p role="status" className="text-base font-bold">
          {ka.common.saved}
        </p>
      ) : null}
      <Button type="submit" full disabled={pending}>
        {mode === "join" ? ka.name.join : ka.common.save}
      </Button>
    </form>
  );
}
