"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateDisplayNameAction } from "@/app/actions/profile";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { errorMessage, georgianFieldError, ka } from "@/i18n/ka";

/** Edit the display name (1-80 characters). */
export function ProfileForm({ initialName }: { initialName: string }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaved(false);
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 80) {
      setError(errorMessage("validation"));
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await updateDisplayNameAction(trimmed);
      if (!res.ok) {
        setError(georgianFieldError(res.fieldErrors?.name) ?? errorMessage(res.error));
        return;
      }
      setName(trimmed);
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field id="profile-name" label={ka.profile.displayName} hint={ka.profile.displayNameHint} error={error ?? undefined}>
        <Input
          id="profile-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setSaved(false);
          }}
          maxLength={80}
          autoComplete="name"
          invalid={!!error}
          required
        />
      </Field>
      {saved ? (
        <p role="status" className="text-base font-bold">
          {ka.profile.saved}
        </p>
      ) : null}
      <Button type="submit" disabled={pending} full className="sm:w-auto">
        {pending ? ka.common.saving : ka.common.save}
      </Button>
    </form>
  );
}
