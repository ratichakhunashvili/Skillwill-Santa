"use client";

import { useState, useTransition, type FormEvent } from "react";
import { saveWishAction } from "@/app/actions/santa";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { WISH_MAX, type SantaError } from "@/contracts";
import { ka } from "@/i18n/ka";

export function WishForm({ wish }: { wish: string }) {
  const [error, setError] = useState<SantaError | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get("wish") ?? "");
    setError(null);
    setSaved(false);
    start(async () => {
      const res = await saveWishAction(value);
      if (res.ok) setSaved(true);
      else setError(res.error);
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <Field id="wish" label={ka.wish.label} hint={ka.wish.hint}>
        <Textarea id="wish" name="wish" rows={4} maxLength={WISH_MAX} defaultValue={wish} onChange={() => setSaved(false)} />
      </Field>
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
  );
}
