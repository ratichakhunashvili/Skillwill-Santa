"use client";

import { Check, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { rerollAliasAction, setAvatarAction, updateRealNameAction } from "@/app/actions/profile";
import { Avatar, avatarSrc } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AVATARS, type AvatarSlug } from "@/contracts";
import { errorMessage, georgianFieldError, ka } from "@/i18n/ka";

/**
 * The generated public identity: icon picker (radio group, 44 px+ targets) and the generated name with a re-roll.
 * Picking another icon changes the noun of the name; the server returns the new name.
 */
export function IdentityEditor({ initialAvatar, initialAlias }: { initialAvatar: AvatarSlug; initialAlias: string }) {
  const router = useRouter();
  const [avatar, setAvatar] = useState<AvatarSlug>(initialAvatar);
  const [alias, setAlias] = useState(initialAlias);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function choose(slug: AvatarSlug) {
    if (slug === avatar) return;
    const previous = avatar;
    setAvatar(slug);
    setError(null);
    startTransition(async () => {
      const res = await setAvatarAction(slug);
      if (!res.ok) {
        setAvatar(previous);
        setError(errorMessage(res.error));
        return;
      }
      setAvatar(res.data.avatar);
      setAlias(res.data.alias);
      router.refresh();
    });
  }

  function reroll() {
    setError(null);
    startTransition(async () => {
      const res = await rerollAliasAction();
      if (!res.ok) {
        setError(errorMessage(res.error));
        return;
      }
      setAlias(res.data.alias);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <Card>
        <h2 className="text-xl font-bold leading-7">{ka.profile.aliasTitle}</h2>
        <div className="mt-4 flex min-w-0 items-center gap-4">
          <Avatar avatar={avatar} size={72} />
          <p data-testid="my-alias" className="min-w-0 break-words text-name font-bold" aria-live="polite">
            {alias}
          </p>
        </div>
        <p className="mt-3 text-meta text-muted">{ka.profile.aliasHint}</p>
        <div className="mt-4">
          <Button variant="secondary" onClick={reroll} disabled={pending} data-testid="alias-reroll">
            <RefreshCw size={18} aria-hidden="true" />
            {ka.profile.reroll}
          </Button>
        </div>
      </Card>

      <Card>
        <fieldset>
          <legend className="mb-1 text-xl font-bold leading-7">{ka.profile.avatarTitle}</legend>
          <p className="mb-4 text-meta text-muted">{ka.profile.avatarHint}</p>
          <div role="radiogroup" aria-label={ka.profile.avatarGroup} className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {AVATARS.map((a) => (
              <label
                key={a.slug}
                className="group relative flex aspect-square min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border-2 border-plum bg-snow p-1 transition-colors hover:bg-blush has-checked:bg-gold has-focus-visible:outline-[3px] has-focus-visible:outline-offset-2 has-focus-visible:outline-plum has-focus-visible:shadow-[0_0_0_2px_var(--color-gold)]"
              >
                <input
                  type="radio"
                  name="avatar"
                  value={a.slug}
                  checked={avatar === a.slug}
                  onChange={() => choose(a.slug)}
                  className="sr-only"
                />
                {/* eslint-disable-next-line @next/next/no-img-element -- static webp icon */}
                <img src={avatarSrc(a.slug, 48)} alt="" width={48} height={48} loading="lazy" className="size-full object-contain" />
                <span className="sr-only">{a.noun}</span>
                <span
                  aria-hidden="true"
                  className="absolute -right-1.5 -top-1.5 hidden size-5 items-center justify-center rounded-full border-2 border-plum bg-plum text-snow group-has-checked:flex"
                >
                  <Check size={12} strokeWidth={4} />
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </Card>

      {error ? <FormError>{error}</FormError> : null}
    </div>
  );
}

/** The private real name: visible only to the person and to admins (1-80 characters). */
export function RealNameForm({ initialName }: { initialName: string }) {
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
      const res = await updateRealNameAction(trimmed);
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
      <Field id="profile-real-name" label={ka.profile.realName} hint={ka.profile.realNameHint} error={error ?? undefined}>
        <Input
          id="profile-real-name"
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
