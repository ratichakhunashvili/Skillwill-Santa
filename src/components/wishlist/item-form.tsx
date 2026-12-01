"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import type { ActionResult, WishlistItem, WishlistItemInput } from "@/contracts";
import { errorMessage, georgianFieldError, ka } from "@/i18n/ka";

type Errors = Partial<Record<"name" | "note" | "url" | "priceGel" | "form", string>>;

/** Add / edit form for one wishlist item. `onSubmit` returns the action result so errors can be shown inline. */
export function ItemForm({
  idPrefix,
  initial,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: {
  idPrefix: string;
  initial?: WishlistItem;
  submitLabel: string;
  pending: boolean;
  onSubmit: (input: WishlistItemInput) => Promise<ActionResult<unknown>>;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [url, setUrl] = useState(initial?.url ?? "");
  const [price, setPrice] = useState(initial?.priceGel != null ? String(initial.priceGel) : "");
  const [errors, setErrors] = useState<Errors>({});

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next: Errors = {};
    let priceGel: number | null = null;
    if (!name.trim()) next.name = errorMessage("validation");
    if (price.trim() !== "") {
      const n = Number(price.replace(",", ".").trim());
      if (!Number.isFinite(n) || n < 0) next.priceGel = ka.eventForm.invalidNumber;
      else priceGel = Math.round(n * 100) / 100;
    }
    const trimmedUrl = url.trim();
    if (trimmedUrl && !/^https?:\/\//i.test(trimmedUrl)) next.url = errorMessage("validation");
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    setErrors({});

    const res = await onSubmit({
      name: name.trim(),
      note: note.trim() || null,
      url: trimmedUrl || null,
      priceGel,
    });
    if (res.ok) {
      if (!initial) {
        setName("");
        setNote("");
        setUrl("");
        setPrice("");
      }
      return;
    }
    const out: Errors = {};
    for (const key of ["name", "note", "url", "priceGel"] as const) {
      const text = georgianFieldError(res.fieldErrors?.[key]);
      if (text) out[key] = text;
    }
    out.form = errorMessage(res.error);
    setErrors(out);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field id={`${idPrefix}-name`} label={ka.wishlist.name} error={errors.name}>
        <Input
          id={`${idPrefix}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={ka.wishlist.namePlaceholder}
          maxLength={200}
          invalid={!!errors.name}
          autoComplete="off"
          required
        />
      </Field>
      <Field id={`${idPrefix}-note`} label={ka.wishlist.note} optionalLabel={ka.common.optional} error={errors.note}>
        <Textarea
          id={`${idPrefix}-note`}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={ka.wishlist.notePlaceholder}
          maxLength={1000}
          rows={2}
          invalid={!!errors.note}
        />
      </Field>
      <Field id={`${idPrefix}-url`} label={ka.wishlist.url} optionalLabel={ka.common.optional} error={errors.url}>
        <Input
          id={`${idPrefix}-url`}
          type="url"
          inputMode="url"
          dir="ltr"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder={ka.wishlist.urlPlaceholder}
          maxLength={2000}
          invalid={!!errors.url}
          autoComplete="off"
        />
      </Field>
      <Field id={`${idPrefix}-price`} label={ka.wishlist.price} optionalLabel={ka.common.optional} error={errors.priceGel}>
        <Input
          id={`${idPrefix}-price`}
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="25"
          invalid={!!errors.priceGel}
        />
      </Field>

      {errors.form ? <FormError>{errors.form}</FormError> : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel ? (
          <Button variant="secondary" onClick={onCancel} disabled={pending}>
            {ka.common.cancel}
          </Button>
        ) : null}
        <Button type="submit" disabled={pending}>
          {pending ? ka.common.saving : submitLabel}
        </Button>
      </div>
    </form>
  );
}
